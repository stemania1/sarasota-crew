"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertRoom, claimClubSeat, lookupAccess, requireStaff } from "@/lib/access";
import { sql, transaction } from "@/lib/db";
import { checked, emailValue, intValue, slugValue, textValue } from "@/lib/format";
import { FormError, GuardError, guardOrigin, guardWrite, isNextRedirect } from "@/lib/guard";
import { setPortal } from "@/lib/portal";
import { getPlan, getProduct } from "@/lib/queries";
import { clearDemoSession, DEMO_ACCOUNTS, ensureDemoRoster, setDemoSession, type DemoKey } from "@/lib/session";
import { currentViewer, type VerifiedViewer } from "@/lib/viewer";

function bounce(path: string, error: unknown): never {
  if (isNextRedirect(error)) throw error;
  const message =
    error instanceof FormError ? error.message : error instanceof GuardError ? error.code : "Could not save that change.";
  const hashAt = path.indexOf("#");
  const hash = hashAt >= 0 ? path.slice(hashAt) : "";
  const base = hashAt >= 0 ? path.slice(0, hashAt) : path;
  const join = base.includes("?") ? "&" : "?";
  redirect(`${base}${join}error=${encodeURIComponent(message)}${hash}`);
}

function refresh() {
  revalidatePath("/", "layout");
}

function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  if (next === "/member/documents" || next === "/member/profile" || /^\/member\/documents\/\d+$/.test(next)) return next;
  if (next === "/admin" || /^\/admin\/[a-z]+$/.test(next)) return next;
  if (next === "/board" || /^\/board\/documents\/\d+$/.test(next)) return next;
  return "/member/documents";
}

function postedDemo(value: FormDataEntryValue | null): DemoKey | null {
  return value === "admin" || value === "member" || value === "board" ? value : null;
}

const TIMEZONES = ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "UTC"];
const LANGUAGES = ["en-US", "en-GB", "es"];
const ROLES = ["member", "parent", "coach", "board", "staff", "admin"];
const MEMBER_STATUS = ["active", "inactive"];
const WAIVERS = ["pending", "complete", "expired"];
const ORDER_STATUS = ["requested", "fulfilled", "cancelled"];
const REG_STATUS = ["submitted", "reviewed", "confirmed"];
const SQUADS = ["High School", "Middle School", "Elementary", "Masters", "All"];
const SEASONS = ["Fall 2026-27", "Spring 2026-27", "Non-regatta"];

function choice(value: string, allowed: string[], label: string): string {
  if (!allowed.includes(value)) throw new FormError(`Choose ${label}.`);
  return value;
}

async function keepLastAdmin(id: number, nextRole: string | null, nextStatus: string | null) {
  const rows = await sql<{ role: string; status: string; sample: boolean; viewer_sub: string | null }>(
    "select role, status, sample, viewer_sub from members where id = $1",
    [id],
  );
  const current = rows[0];
  if (!current || current.sample || !current.viewer_sub) return;
  const stays = nextRole === "admin" && nextStatus === "active";
  if (current.role !== "admin" || current.status !== "active" || stays) return;
  const others = await sql<{ n: number }>(
    `select count(*)::int as n from members
     where role = 'admin' and status = 'active' and sample = false and viewer_sub is not null and id <> $1`,
    [id],
  );
  if (Number(others[0]?.n ?? 0) === 0) throw new FormError("The directory needs one active admin.");
}

export async function enterPortal(formData: FormData) {
  const requested = safeNext(formData.get("next"));
  let destination = requested;
  try {
    await guardOrigin();
    const current = await currentViewer();
    const demo = postedDemo(formData.get("account"));
    const demoAllowed = !current.verified || (current.verified && current.simulated && current.sub.startsWith("demo:"));
    let staff = false;
    if (demo && demoAllowed) {
      await ensureDemoRoster();
      await setDemoSession(demo);
      const account = DEMO_ACCOUNTS[demo];
      const viewer: VerifiedViewer = {
        verified: true,
        simulated: true,
        sub: account.sub,
        kind: "person",
        email: account.email,
        name: account.name,
        stage: "production",
      };
      const access = await lookupAccess(viewer);
      if (!access.member) throw new FormError("The club directory does not include this account. A staff admin can add it.");
      staff = access.staff;
    } else {
      if (!current.verified || current.sub === "") throw new GuardError("auth");
      const access = await claimClubSeat(current);
      if (!access.member) throw new FormError("The club directory does not include this account. A staff admin can add it.");
      staff = access.staff;
    }
    if (requested.startsWith("/admin") && !staff) destination = "/member/documents";
    await setPortal("member");
  } catch (error) {
    bounce(`/login?next=${encodeURIComponent(requested)}`, error);
  }
  redirect(destination);
}

export async function leavePortal() {
  try {
    await guardOrigin();
    const viewer = await currentViewer();
    if (!viewer.verified || viewer.sub === "") throw new GuardError("auth");
    if (viewer.sub.startsWith("demo:")) await clearDemoSession();
    await setPortal("guest");
  } catch (error) {
    bounce("/", error);
  }
  redirect("/");
}

export async function updateProfile(formData: FormData) {
  const back = "/member/profile";
  try {
    const viewer = await guardWrite();
    const access = await claimClubSeat(viewer);
    if (!access.member) throw new FormError("The club directory does not include this account. A staff admin can add it.");
    const name = textValue(formData, "display_name", 80, true, "your name");
    const email = emailValue(formData, "email", false);
    const timezone = choice(textValue(formData, "timezone", 60, true, "a time zone"), TIMEZONES, "a time zone");
    const language = choice(textValue(formData, "language", 20, true, "a language"), LANGUAGES, "a language");
    const dark = checked(formData, "dark_mode");
    await sql(
      `update members set display_name = $1, email = $2, timezone = $3, language = $4, dark_mode = $5 where viewer_sub = $6`,
      [name, email, timezone, language, dark, viewer.sub],
    );
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}

function honeypot(formData: FormData): boolean {
  const trap = formData.get("company_website");
  return typeof trap === "string" && trap.trim() !== "";
}

export async function sendContact(formData: FormData) {
  const back = "/#contact";
  if (honeypot(formData)) redirect("/?sent=1#contact");
  try {
    const viewer = await guardWrite();
    await assertRoom(viewer.sub, "submission");
    const name = textValue(formData, "name", 80, true, "your name");
    const email = emailValue(formData, "email");
    const subject = textValue(formData, "subject", 140, true, "a subject");
    const phone = textValue(formData, "phone", 40, false, "a phone");
    const message = textValue(formData, "message", 4000, true, "a message");
    await sql(
      `insert into submissions (kind, name, email, phone, subject, message, viewer_sub) values ('contact', $1, $2, $3, $4, $5, $6)`,
      [name, email, phone, subject, message, viewer.sub],
    );
  } catch (error) {
    bounce("/#contact", error);
  }
  refresh();
  redirect("/?sent=1#contact");
}

export async function sendNewsletter(formData: FormData) {
  if (honeypot(formData)) redirect("/?sent=1");
  try {
    const viewer = await guardWrite();
    await assertRoom(viewer.sub, "submission");
    const email = emailValue(formData, "email");
    const name = textValue(formData, "name", 80, false, "a name");
    await sql(
      `insert into submissions (kind, name, email, viewer_sub) values ('newsletter', $1, $2, $3)`,
      [name, email, viewer.sub],
    );
  } catch (error) {
    bounce("/", error);
  }
  refresh();
  redirect("/?sent=1");
}

export async function requestInterest(formData: FormData) {
  let back = "/join";
  try {
    const program = textValue(formData, "program", 80, true, "a program");
    const slug = textValue(formData, "return_slug", 120, true, "a page");
    if (!/^[a-z0-9/-]+$/.test(slug)) throw new FormError("That page is not a request form.");
    back = `/${slug}`;
    if (!back.startsWith("/join") && !back.startsWith("/support")) throw new FormError("That page is not a request form.");
    const viewer = await guardWrite();
    await assertRoom(viewer.sub, "submission");
    const name = textValue(formData, "name", 80, true, "your name");
    const email = emailValue(formData, "email");
    const phone = textValue(formData, "phone", 40, false, "a phone");
    const message = textValue(formData, "message", 2000, false, "a note");
    await sql(
      `insert into submissions (kind, name, email, phone, message, program, viewer_sub) values ('interest', $1, $2, $3, $4, $5, $6)`,
      [name, email, phone, message, program, viewer.sub],
    );
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?sent=1`);
}

const REG_KEYS = [
  "athleteFirst", "athleteLast", "email", "address", "address2", "city", "country", "state", "postal", "mobile",
  "accountName", "gender", "dob", "shirt", "heard", "motherFirst", "motherLast", "motherPhone", "motherEmail",
  "fatherFirst", "fatherLast", "fatherPhone", "fatherEmail", "medications", "surgeries", "chronic", "physician",
  "tetanus", "insurance", "policy",
] as const;

export async function submitRegistration(formData: FormData) {
  const planSlug = textValue(formData, "plan_slug", 80, true, "a plan");
  const back = `/join/adult/masters/${planSlug}/sign-up`;
  try {
    const viewer = await guardWrite();
    await assertRoom(viewer.sub, "registration");
    const plan = await getPlan(planSlug);
    if (!plan || !plan.active) throw new FormError("That plan is not open.");
    if (!checked(formData, "safe_sport") || !checked(formData, "hipaa") || !checked(formData, "release")) {
      throw new FormError("Acknowledge SafeSport, HIPAA, and the release to continue.");
    }
    const payload: Record<string, string> = {};
    for (const key of REG_KEYS) {
      const required = ["athleteFirst", "athleteLast", "email", "address", "city", "state", "postal", "mobile"].includes(key);
      const label = key.replace(/([A-Z])/g, " $1").toLowerCase();
      payload[key] = key === "email" || key.endsWith("Email")
        ? emailValue(formData, key, key === "email")
        : textValue(formData, key, 500, required, label);
    }
    payload.safeSport = "yes";
    payload.hipaa = "yes";
    payload.release = "yes";
    await sql(
      `insert into registrations (plan_slug, plan_name, viewer_sub, payload, waiver_safe_sport, waiver_hipaa, waiver_release)
       values ($1, $2, $3, $4, true, true, true)`,
      [plan.slug, plan.name, viewer.sub, JSON.stringify(payload)],
    );
    await sql(
      "update members set waiver_status = 'complete', plan_name = $1 where viewer_sub = $2",
      [plan.name, viewer.sub],
    );
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?received=1`);
}

export async function requestProduct(formData: FormData) {
  const slug = textValue(formData, "slug", 80, true, "an item");
  const back = `/store/item/${slug}`;
  try {
    const viewer = await guardWrite();
    await assertRoom(viewer.sub, "order");
    const product = await getProduct(slug);
    if (!product || !product.active) throw new FormError("That item is not available.");
    const quantity = intValue(formData, "quantity", 1, 10, "a quantity from 1 to 10");
    const name = textValue(formData, "name", 80, true, "your name");
    const email = emailValue(formData, "email");
    await transaction(async (query) => {
      const updated = await query<{ id: number }>(
        "update products set inventory = inventory - $1 where id = $2 and active and inventory >= $1 returning id",
        [quantity, product.id],
      );
      if (updated.length === 0) throw new FormError("Not enough of that item is in stock.");
      await query(
        `insert into orders (product_id, product_name, quantity, buyer_name, buyer_email, viewer_sub) values ($1, $2, $3, $4, $5, $6)`,
        [product.id, product.name, quantity, name, email, viewer.sub],
      );
    });
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?sent=1`);
}

export async function pledgeGift(formData: FormData) {
  const fundSlug = textValue(formData, "fund", 80, true, "a fund");
  const back = `/support/donate/${fundSlug}`;
  try {
    const viewer = await guardWrite();
    await assertRoom(viewer.sub, "donation");
    const amount = intValue(formData, "amount", 1, 1000000, "an amount in dollars");
    const name = textValue(formData, "name", 80, true, "your name");
    const email = emailValue(formData, "email");
    const note = textValue(formData, "note", 1000, false, "a note");
    const fund = await sql<{ name: string }>("select name from funds where slug = $1 and active", [fundSlug]);
    if (fund.length === 0) throw new FormError("That fund is not open.");
    await sql(
      `insert into donations (fund_slug, fund_name, amount_cents, donor_name, donor_email, note, viewer_sub)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [fundSlug, fund[0].name, amount * 100, name, email, note, viewer.sub],
    );
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?sent=1`);
}

export async function saveSettings(formData: FormData) {
  const back = "/admin/content?tab=settings";
  try {
    await requireStaff();
    const keys = ["top_address", "mailing_address", "phone", "email", "facebook", "twitter", "instagram", "tagline"];
    for (const key of keys) {
      const value = textValue(formData, key, 240, true, key.replaceAll("_", " "));
      await sql(
        `insert into settings (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`,
        [key, value],
      );
    }
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}&saved=1`);
}

export async function saveHero(formData: FormData) {
  const back = "/admin/content?tab=hero";
  try {
    await requireStaff();
    const id = textValue(formData, "id", 12, false, "id");
    const title = textValue(formData, "title", 120, true, "a title");
    const subtitle = textValue(formData, "subtitle", 180, true, "a subtitle");
    const kicker = textValue(formData, "kicker", 120, false, "a kicker");
    const theme = choice(textValue(formData, "theme", 20, true, "a theme"), ["harbor", "regional", "nationals", "bronze"], "a theme");
    const active = checked(formData, "active");
    if (id) {
      await sql(
        "update hero_slides set title = $1, subtitle = $2, kicker = $3, theme = $4, active = $5 where id = $6",
        [title, subtitle, kicker, theme, active, Number(id)],
      );
    } else {
      await sql(
        "insert into hero_slides (title, subtitle, kicker, theme, active, sort_order) values ($1, $2, $3, $4, $5, (select coalesce(max(sort_order), 0) + 1 from hero_slides))",
        [title, subtitle, kicker, theme, active],
      );
    }
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}&saved=1`);
}

export async function deleteHero(formData: FormData) {
  const back = "/admin/content?tab=hero";
  try {
    await requireStaff();
    await sql("delete from hero_slides where id = $1", [intValue(formData, "id", 1, 1000000, "a slide")]);
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}&saved=1`);
}

export async function moveHero(formData: FormData) {
  const back = "/admin/content?tab=hero";
  try {
    await requireStaff();
    const id = intValue(formData, "id", 1, 1000000, "a slide");
    const direction = textValue(formData, "direction", 8, true, "a direction");
    const rows = await sql<{ id: number; sort_order: number }>("select id, sort_order from hero_slides order by sort_order, id");
    const index = rows.findIndex((row) => row.id === id);
    const swap = rows[index + (direction === "up" ? -1 : 1)];
    if (index >= 0 && swap) {
      await transaction(async (query) => {
        await query("update hero_slides set sort_order = $1 where id = $2", [swap.sort_order, id]);
        await query("update hero_slides set sort_order = $1 where id = $2", [rows[index].sort_order, swap.id]);
      });
    }
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}&saved=1`);
}

export async function savePage(formData: FormData) {
  const back = "/admin/content?tab=pages";
  try {
    await requireStaff();
    const existing = textValue(formData, "existing_slug", 140, false, "slug");
    const slug = existing || slugValue(textValue(formData, "slug", 140, true, "an address"));
    if (!/^[a-z0-9]+(?:\/[a-z0-9-]+)*$/.test(slug)) throw new FormError("Use a simple page address.");
    if (/^(admin|member|api|brand)(\/|$)/.test(slug)) throw new FormError("That address is reserved.");
    const title = textValue(formData, "title", 140, true, "a title");
    const section = choice(textValue(formData, "section", 20, true, "a section"), ["home", "join", "about", "support", "events", "other"], "a section");
    const summary = textValue(formData, "summary", 300, false, "a summary");
    const body = textValue(formData, "body", 20000, false, "the page");
    await sql(
      `insert into pages (slug, title, section, summary, body) values ($1, $2, $3, $4, $5)
       on conflict (slug) do update set title = excluded.title, section = excluded.section, summary = excluded.summary, body = excluded.body, updated_at = now()`,
      [slug, title, section, summary, body],
    );
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}&saved=1`);
}

export async function savePerson(formData: FormData) {
  const back = "/admin/content?tab=people";
  try {
    await requireStaff();
    const id = textValue(formData, "id", 12, false, "id");
    const name = textValue(formData, "name", 80, true, "a name");
    const role = textValue(formData, "role_title", 80, true, "a role");
    const group = choice(textValue(formData, "group_name", 20, true, "a group"), ["coach", "staff", "board"], "a group");
    const bio = textValue(formData, "bio", 1000, false, "a bio");
    const active = checked(formData, "active");
    if (id) {
      await sql("update people set name = $1, role_title = $2, group_name = $3, bio = $4, active = $5 where id = $6", [name, role, group, bio, active, Number(id)]);
    } else {
      await sql("insert into people (name, role_title, group_name, bio, active, sort_order) values ($1, $2, $3, $4, $5, 100)", [name, role, group, bio, active]);
    }
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}&saved=1`);
}

export async function deletePerson(formData: FormData) {
  const back = "/admin/content?tab=people";
  try {
    await requireStaff();
    await sql("delete from people where id = $1", [intValue(formData, "id", 1, 1000000, "a person")]);
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}&saved=1`);
}

export async function saveEvent(formData: FormData) {
  const back = "/admin/events";
  try {
    await requireStaff();
    const id = textValue(formData, "id", 12, false, "id");
    const title = textValue(formData, "title", 160, true, "a title");
    const kind = choice(textValue(formData, "kind", 20, true, "a type"), ["regatta", "other"], "a type");
    const squad = choice(textValue(formData, "squad", 40, true, "a squad"), SQUADS, "a squad");
    const season = choice(textValue(formData, "season", 40, true, "a season"), SEASONS, "a season");
    const eventDate = textValue(formData, "event_date", 10, true, "a date");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) throw new FormError("Use a YYYY-MM-DD date.");
    const start = textValue(formData, "start_time", 5, true, "a time");
    if (!/^\d{2}:\d{2}$/.test(start)) throw new FormError("Use a HH:MM time.");
    const location = textValue(formData, "location", 160, true, "a location");
    const description = textValue(formData, "description", 1000, false, "a description");
    const active = checked(formData, "active");
    const values = [title, kind, squad, season, eventDate, start, location, description, active];
    if (id) {
      await sql(
        "update events set title=$1, kind=$2, squad=$3, season=$4, event_date=$5, start_time=$6, location=$7, description=$8, active=$9 where id=$10",
        [...values, Number(id)],
      );
    } else {
      await sql(
        "insert into events (title, kind, squad, season, event_date, start_time, location, description, active) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        values,
      );
    }
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}

export async function deleteEvent(formData: FormData) {
  const back = "/admin/events";
  try {
    await requireStaff();
    await sql("delete from events where id = $1", [intValue(formData, "id", 1, 1000000, "an event")]);
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}

export async function savePlan(formData: FormData) {
  const back = "/admin/memberships";
  try {
    await requireStaff();
    const id = intValue(formData, "id", 1, 1000000, "a plan");
    const name = textValue(formData, "name", 80, true, "a name");
    const price = intValue(formData, "price", 0, 100000, "a price in dollars");
    const interval = textValue(formData, "interval_label", 12, false, "an interval");
    const description = textValue(formData, "description", 400, false, "a description");
    const active = checked(formData, "active");
    await sql(
      "update plans set name = $1, price_cents = $2, interval_label = $3, description = $4, active = $5 where id = $6",
      [name, price * 100, interval, description, active, id],
    );
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}

export async function updateRegistration(formData: FormData) {
  const back = "/admin/registrations";
  try {
    await requireStaff();
    const id = intValue(formData, "id", 1, 1000000, "a registration");
    const status = choice(textValue(formData, "status", 20, true, "a status"), REG_STATUS, "a status");
    await sql("update registrations set status = $1 where id = $2", [status, id]);
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}

const ALLOWED_MIME = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp", "text/plain", "text/markdown"]);

export async function saveDocument(formData: FormData) {
  const back = "/admin/documents";
  try {
    const viewer = await requireStaff();
    const id = textValue(formData, "id", 12, false, "id");
    if (!id) await assertRoom(viewer.sub, "document");
    const title = textValue(formData, "title", 160, true, "a title");
    const category = textValue(formData, "category", 80, true, "a category");
    const description = textValue(formData, "description", 400, false, "a description");
    const visibility = choice(textValue(formData, "visibility", 20, true, "an audience"), ["member", "public", "board"], "an audience");
    const content = textValue(formData, "content_text", 100000, false, "document text");
    let mime = "text/plain";
    let filename = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "document"}.txt`;
    let fileBase64: string | null = null;
    const file = formData.get("file");
    if (file instanceof File && file.size > 0) {
      if (file.size > 1_500_000) throw new FormError("Files must be 1.5 MB or smaller.");
      if (!ALLOWED_MIME.has(file.type)) throw new FormError("Upload a PDF, PNG, JPEG, WebP, or text file.");
      mime = file.type;
      filename = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 80) || filename;
      fileBase64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    } else if (!id && content === "") {
      throw new FormError("Add document text or a file.");
    }
    await sql(
      `insert into doc_categories (name, audience, sort_order) values ($1, $2, 50)
       on conflict (name) do update set audience = excluded.audience`,
      [category, visibility],
    );
    if (id) {
      if (fileBase64) {
        await sql(
          `update documents set title=$1, category=$2, description=$3, visibility=$4, filename=$5, mime=$6, content_text=$7, file_base64=$8 where id=$9`,
          [title, category, description, visibility, filename, mime, content, fileBase64, Number(id)],
        );
      } else {
        await sql(
          `update documents set title=$1, category=$2, description=$3, visibility=$4, content_text=case when $5 = '' then content_text else $5 end where id=$6`,
          [title, category, description, visibility, content, Number(id)],
        );
      }
    } else {
      await sql(
        `insert into documents (title, category, description, visibility, filename, mime, content_text, file_base64, sort_order, uploaded_by)
         values ($1,$2,$3,$4,$5,$6,$7,$8, (select coalesce(max(sort_order), 0) + 1 from documents), $9)`,
        [title, category, description, visibility, filename, mime, content, fileBase64, viewer.sub],
      );
    }
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}

export async function deleteDocument(formData: FormData) {
  const back = "/admin/documents";
  try {
    await requireStaff();
    await sql("delete from documents where id = $1", [intValue(formData, "id", 1, 1000000, "a document")]);
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}

export async function saveProduct(formData: FormData) {
  const back = "/admin/store";
  try {
    await requireStaff();
    const id = textValue(formData, "id", 12, false, "id");
    const name = textValue(formData, "name", 80, true, "a name");
    const slug = slugValue(textValue(formData, "slug", 80, true, "an address")).replaceAll("/", "-");
    const category = choice(textValue(formData, "category", 20, true, "a category"), ["Accessories", "Clothing"], "a category");
    const price = intValue(formData, "price", 0, 10000, "a price in dollars");
    const inventory = intValue(formData, "inventory", 0, 100000, "inventory");
    const description = textValue(formData, "description", 400, false, "a description");
    const active = checked(formData, "active");
    if (id) {
      await sql(
        "update products set name=$1, slug=$2, category=$3, price_cents=$4, inventory=$5, description=$6, active=$7 where id=$8",
        [name, slug, category, price * 100, inventory, description, active, Number(id)],
      );
    } else {
      await sql(
        "insert into products (name, slug, category, price_cents, inventory, description, active) values ($1,$2,$3,$4,$5,$6,$7)",
        [name, slug, category, price * 100, inventory, description, active],
      );
    }
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}

export async function deleteProduct(formData: FormData) {
  const back = "/admin/store";
  try {
    await requireStaff();
    await sql("delete from products where id = $1", [intValue(formData, "id", 1, 1000000, "a product")]);
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}

export async function updateOrder(formData: FormData) {
  const back = "/admin/store";
  try {
    await requireStaff();
    const status = choice(textValue(formData, "status", 20, true, "a status"), ORDER_STATUS, "a status");
    await sql("update orders set status = $1 where id = $2", [status, intValue(formData, "id", 1, 1000000, "an order")]);
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}

export async function saveFund(formData: FormData) {
  const back = "/admin/donations";
  try {
    await requireStaff();
    const id = intValue(formData, "id", 1, 1000000, "a fund");
    const name = textValue(formData, "name", 80, true, "a name");
    const description = textValue(formData, "description", 600, false, "a description");
    const goal = intValue(formData, "goal", 0, 10000000, "a goal in dollars");
    const active = checked(formData, "active");
    await sql("update funds set name=$1, description=$2, goal_cents=$3, active=$4 where id=$5", [name, description, goal * 100, active, id]);
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}

export async function saveMember(formData: FormData) {
  const back = "/admin/members";
  try {
    await requireStaff();
    const id = textValue(formData, "id", 12, false, "id");
    const name = textValue(formData, "display_name", 80, true, "a name");
    const email = emailValue(formData, "email", false);
    const role = choice(textValue(formData, "role", 20, true, "a role"), ROLES, "a role");
    const status = choice(textValue(formData, "status", 20, true, "a status"), MEMBER_STATUS, "a status");
    const plan = textValue(formData, "plan_name", 80, false, "a plan");
    const waiver = choice(textValue(formData, "waiver_status", 20, true, "a waiver status"), WAIVERS, "a waiver status");
    if (id) {
      const memberId = Number(id);
      await keepLastAdmin(memberId, role, status);
      await sql(
        "update members set display_name=$1, email=$2, role=$3, status=$4, plan_name=$5, waiver_status=$6 where id=$7",
        [name, email, role, status, plan, waiver, memberId],
      );
    } else {
      await sql(
        "insert into members (display_name, email, role, status, plan_name, waiver_status, sample) values ($1,$2,$3,$4,$5,$6,false)",
        [name, email, role, status, plan, waiver],
      );
    }
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}

export async function deleteMember(formData: FormData) {
  const back = "/admin/members";
  try {
    const viewer = await requireStaff();
    const id = intValue(formData, "id", 1, 1000000, "a member");
    const rows = await sql<{ viewer_sub: string | null }>("select viewer_sub from members where id = $1", [id]);
    if (rows[0]?.viewer_sub && rows[0].viewer_sub === viewer.sub) {
      throw new FormError("That row is the signed-in viewer's profile.");
    }
    await keepLastAdmin(id, null, null);
    await sql("delete from members where id = $1", [id]);
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}

export async function updateSubmission(formData: FormData) {
  const back = "/admin/inbox";
  try {
    await requireStaff();
    const id = intValue(formData, "id", 1, 1000000, "a message");
    if (formData.get("intent") === "delete") {
      await sql("delete from submissions where id = $1", [id]);
    } else {
      await sql("update submissions set read = true where id = $1", [id]);
    }
  } catch (error) {
    bounce(back, error);
  }
  refresh();
  redirect(`${back}?saved=1`);
}
