import Link from "next/link";
import { notFound } from "next/navigation";
import { claimClubSeat } from "@/lib/access";
import { Flash } from "@/components/chrome";
import { SubmitButton } from "@/components/interactive";
import { dollars, prettyStamp, priceLabel } from "@/lib/format";
import {
  dashboard,
  getRegistration,
  getSettings,
  listCategories,
  listDonations,
  listEvents,
  listFunds,
  listHero,
  listMembers,
  listOrders,
  listPages,
  listPeople,
  listPlans,
  listProducts,
  listRegistrations,
  listSubmissions,
  listDocuments,
} from "@/lib/queries";
import {
  deleteDocument,
  deleteEvent,
  deleteHero,
  deleteMember,
  deletePerson,
  deleteProduct,
  moveHero,
  saveDocument,
  saveEvent,
  saveFund,
  saveHero,
  saveMember,
  savePage,
  savePerson,
  savePlan,
  saveProduct,
  saveSettings,
  updateOrder,
  updateRegistration,
  updateSubmission,
} from "@/server/actions";
import { currentViewer, viewerLabel } from "@/lib/viewer";

export const dynamic = "force-dynamic";

const LINKS = [
  ["", "Overview"],
  ["content", "Pages & content"],
  ["events", "Events & regattas"],
  ["memberships", "Memberships"],
  ["registrations", "Registrations"],
  ["documents", "Documents"],
  ["store", "Crew store"],
  ["donations", "Donations"],
  ["members", "Members & roles"],
  ["inbox", "Inbox"],
];

type Query = Record<string, string | string[] | undefined>;
function q(query: Query, key: string) {
  const value = query[key];
  return Array.isArray(value) ? value[0] : value;
}

const PAYLOAD: [string, string][] = [
  ["athleteFirst", "Athlete first name"], ["athleteLast", "Athlete last name"], ["email", "Email"],
  ["address", "Address"], ["address2", "Address 2"], ["city", "City"], ["country", "Country"],
  ["state", "State"], ["postal", "Postal code"], ["mobile", "Mobile"], ["accountName", "Account name"],
  ["gender", "Gender"], ["dob", "Date of birth"], ["shirt", "Shirt size"], ["heard", "How they heard"],
  ["motherFirst", "Mother first name"], ["motherLast", "Mother last name"], ["motherPhone", "Mother phone"], ["motherEmail", "Mother email"],
  ["fatherFirst", "Father first name"], ["fatherLast", "Father last name"], ["fatherPhone", "Father phone"], ["fatherEmail", "Father email"],
  ["medications", "Medications"], ["surgeries", "Surgeries"], ["chronic", "Chronic illness"], ["physician", "Under physician care"],
  ["tetanus", "Tetanus date"], ["insurance", "Insurance company"], ["policy", "Policy number"],
];

export default async function AdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<Query>;
}) {
  const parts = (await params).section ?? [];
  const section = parts[0] ?? "";
  if (parts.length > 1) notFound();
  if (!LINKS.some(([href]) => href === section)) notFound();
  const query = await searchParams;
  const viewer = await currentViewer();
  if (!viewer.verified) {
    return (
      <div className="site-wrap page-pad">
        <h1>Staff portal</h1>
        <p>Log in with the demo admin account. This portal does not need a Grok Build sign-in header.</p>
        <p><Link href="/login?next=/admin">Log in</Link></p>
      </div>
    );
  }
  const access = await claimClubSeat(viewer);
  if (!access.staff) {
    return (
      <div className="site-wrap page-pad">
        <h1>Staff portal</h1>
        <p>This portal is for directory roles staff and admin. Log in as the demo admin, or ask a club admin to add this account.</p>
        <p><Link href="/login?next=/admin">Back to login</Link></p>
      </div>
    );
  }
  const flash = <Flash saved={q(query, "saved")} error={q(query, "error")} />;
  return (
    <div className="admin-shell">
      <aside className="side">
        <p><Link href="/">View the site</Link></p>
        <p><Link href="/board">Board portal</Link></p>
        {LINKS.map(([href, label]) => (
          <Link key={href || "home"} href={href ? `/admin/${href}` : "/admin"} aria-current={section === href ? "page" : undefined}>{label}</Link>
        ))}
        <p className="muted">{viewerLabel(viewer)}{viewer.simulated ? " · simulated" : ""}{viewer.kind === "key" ? " · API key" : ""}</p>
      </aside>
      <div className="admin-main">
        {flash}
        {section === "" ? <Overview /> : null}
        {section === "content" ? <Content query={query} /> : null}
        {section === "events" ? <Events query={query} /> : null}
        {section === "memberships" ? <Plans /> : null}
        {section === "registrations" ? <Registrations query={query} /> : null}
        {section === "documents" ? <Documents query={query} /> : null}
        {section === "store" ? <Store query={query} /> : null}
        {section === "donations" ? <Donations /> : null}
        {section === "members" ? <Members viewerSub={viewer.sub} query={query} /> : null}
        {section === "inbox" ? <Inbox /> : null}
      </div>
    </div>
  );
}

async function Overview() {
  const stats = await dashboard();
  const submissions = (await listSubmissions()).slice(0, 5);
  const registrations = (await listRegistrations()).slice(0, 5);
  return (
    <>
      <h1>Dashboard</h1>
      <p className="muted">Counts include the sample records shipped with the site. New submissions land in the same lists.</p>
      <div className="stats">
        <div className="stat"><strong>{stats.active_members}</strong> Active members</div>
        <div className="stat"><strong>{stats.upcoming_events}</strong> Upcoming events</div>
        <div className="stat"><strong>{stats.unread_inbox}</strong> Unread inbox</div>
        <div className="stat"><strong>{stats.documents}</strong> Documents</div>
        <div className="stat"><strong>{stats.open_orders}</strong> Open store requests</div>
        <div className="stat"><strong>{dollars(stats.donation_cents)}</strong> Pledges recorded</div>
        <div className="stat"><strong>{stats.registrations}</strong> Registrations to review</div>
      </div>
      <h2>Recent inbox</h2>
      <ul>{submissions.map((item) => <li key={item.id}>{item.kind}: {item.name || item.email} {item.sample ? <span className="sample">Sample</span> : null}</li>)}</ul>
      <h2>Recent registrations</h2>
      <ul>{registrations.map((item) => <li key={item.id}>{item.plan_name} · {item.status} {item.sample ? <span className="sample">Sample</span> : null}</li>)}</ul>
    </>
  );
}

async function Content({ query }: { query: Query }) {
  const tab = q(query, "tab") ?? "hero";
  const slides = await listHero();
  const pages = await listPages();
  const people = await listPeople();
  const settings = await getSettings();
  const editing = slides.find((slide) => String(slide.id) === q(query, "edit"));
  const page = pages.find((item) => item.slug === (q(query, "slug") ?? "home")) ?? pages[0];
  const person = people.find((item) => String(item.id) === q(query, "person"));
  return (
    <>
      <h1>Pages & content</h1>
      <p>
        <Link href="/admin/content?tab=hero">Hero</Link> · <Link href="/admin/content?tab=pages">Pages</Link> · <Link href="/admin/content?tab=people">Roster</Link> · <Link href="/admin/content?tab=settings">Contact details</Link>
      </p>
      {tab === "hero" ? (
        <>
          <table className="admin-table">
            <tbody>
              {slides.map((slide) => (
                <tr key={slide.id}>
                  <td>{slide.sort_order}. {slide.title}{slide.active ? "" : " (hidden)"}</td>
                  <td>
                    <Link href={`/admin/content?tab=hero&edit=${slide.id}`}>Edit</Link>
                    <form action={moveHero} style={{ display: "inline" }}><input type="hidden" name="id" value={slide.id} /><input type="hidden" name="direction" value="up" /><button type="submit">Up</button></form>
                    <form action={moveHero} style={{ display: "inline" }}><input type="hidden" name="id" value={slide.id} /><input type="hidden" name="direction" value="down" /><button type="submit">Down</button></form>
                    <form action={deleteHero} style={{ display: "inline" }}><input type="hidden" name="id" value={slide.id} /><button type="submit">Delete</button></form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <form action={saveHero} className="card">
            <h2>{editing ? "Edit slide" : "Add slide"}</h2>
            {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
            <label className="field"><span>Kicker</span><input name="kicker" defaultValue={editing?.kicker ?? ""} /></label>
            <label className="field"><span>Title</span><input name="title" defaultValue={editing?.title ?? ""} required /></label>
            <label className="field"><span>Subtitle</span><input name="subtitle" defaultValue={editing?.subtitle ?? ""} required /></label>
            <label className="field"><span>Theme</span>
              <select name="theme" defaultValue={editing?.theme ?? "harbor"}>
                <option value="harbor">Harbor</option><option value="regional">Regional</option><option value="nationals">Nationals</option><option value="bronze">Bronze</option>
              </select>
            </label>
            <label className="check"><input type="checkbox" name="active" defaultChecked={editing?.active ?? true} /> Active</label>
            <SubmitButton>Save slide</SubmitButton>
          </form>
        </>
      ) : null}
      {tab === "pages" && page ? (
        <div className="grid-2">
          <div>{pages.map((item) => <p key={item.slug}><Link href={`/admin/content?tab=pages&slug=${encodeURIComponent(item.slug)}`}>{item.title}</Link></p>)}</div>
          <form action={savePage} className="card">
            <h2>Edit {page.title}</h2>
            <input type="hidden" name="existing_slug" value={page.slug} />
            <label className="field"><span>Title</span><input name="title" defaultValue={page.title} required /></label>
            <label className="field"><span>Section</span>
              <select name="section" defaultValue={page.section}>{["home","join","about","support","events","other"].map((item) => <option key={item}>{item}</option>)}</select>
            </label>
            <label className="field"><span>Summary</span><input name="summary" defaultValue={page.summary} /></label>
            <label className="field"><span>Body</span><textarea name="body" defaultValue={page.body} style={{ minHeight: 280 }} /></label>
            <SubmitButton>Save page</SubmitButton>
          </form>
          <form action={savePage} className="card">
            <h2>Add a page</h2>
            <label className="field"><span>Address</span><input name="slug" placeholder="about/new-page" required /></label>
            <label className="field"><span>Title</span><input name="title" required /></label>
            <label className="field"><span>Section</span><select name="section"><option>other</option><option>join</option><option>about</option><option>support</option><option>events</option></select></label>
            <label className="field"><span>Summary</span><input name="summary" /></label>
            <label className="field"><span>Body</span><textarea name="body" /></label>
            <SubmitButton>Add page</SubmitButton>
          </form>
        </div>
      ) : null}
      {tab === "people" ? (
        <>
          <table className="admin-table">
            <tbody>
              {people.map((item) => (
                <tr key={item.id}>
                  <td>{item.group_name}: {item.name} — {item.role_title}</td>
                  <td>
                    <Link href={`/admin/content?tab=people&person=${item.id}`}>Edit</Link>
                    <form action={deletePerson} style={{ display: "inline" }}><input type="hidden" name="id" value={item.id} /><button type="submit">Delete</button></form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <form action={savePerson} className="card">
            <h2>{person ? "Edit seat" : "Add seat"}</h2>
            {person ? <input type="hidden" name="id" value={person.id} /> : null}
            <label className="field"><span>Name</span><input name="name" defaultValue={person?.name ?? ""} required /></label>
            <label className="field"><span>Role</span><input name="role_title" defaultValue={person?.role_title ?? ""} required /></label>
            <label className="field"><span>Group</span>
              <select name="group_name" defaultValue={person?.group_name ?? "coach"}><option value="coach">coach</option><option value="staff">staff</option><option value="board">board</option></select>
            </label>
            <label className="field"><span>Bio</span><textarea name="bio" defaultValue={person?.bio ?? ""} /></label>
            <label className="check"><input type="checkbox" name="active" defaultChecked={person?.active ?? true} /> Active</label>
            <SubmitButton>Save roster</SubmitButton>
          </form>
        </>
      ) : null}
      {tab === "settings" ? (
        <form action={saveSettings} className="card">
          {(["top_address", "mailing_address", "phone", "email", "facebook", "twitter", "instagram", "tagline"] as const).map((key) => (
            <label key={key} className="field"><span>{key.replaceAll("_", " ")}</span><input name={key} defaultValue={settings[key] ?? ""} required /></label>
          ))}
          <SubmitButton>Save contact details</SubmitButton>
        </form>
      ) : null}
    </>
  );
}

async function Events({ query }: { query: Query }) {
  const events = await listEvents();
  const editing = events.find((event) => String(event.id) === q(query, "edit"));
  return (
    <>
      <h1>Events & regattas</h1>
      <table className="admin-table">
        <tbody>
          {events.map((event) => (
            <tr key={event.id}>
              <td>{event.event_date} {event.start_time} · {event.squad} · {event.title}{event.active ? "" : " (hidden)"}</td>
              <td>
                <Link href={`/admin/events?edit=${event.id}`}>Edit</Link>
                <form action={deleteEvent} style={{ display: "inline" }}><input type="hidden" name="id" value={event.id} /><button type="submit">Delete</button></form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <EventForm event={editing} />
    </>
  );
}

function EventForm({ event }: { event?: Awaited<ReturnType<typeof listEvents>>[number] }) {
  return (
    <form action={saveEvent} className="card">
      <h2>{event ? "Edit event" : "Add event"}</h2>
      {event ? <input type="hidden" name="id" value={event.id} /> : null}
      <label className="field"><span>Title</span><input name="title" defaultValue={event?.title ?? ""} required /></label>
      <label className="field"><span>Type</span>
        <select name="kind" defaultValue={event?.kind ?? "regatta"}><option value="regatta">regatta</option><option value="other">other</option></select>
      </label>
      <label className="field"><span>Squad</span>
        <select name="squad" defaultValue={event?.squad ?? "High School"}>{["High School","Middle School","Elementary","Masters","All"].map((item) => <option key={item}>{item}</option>)}</select>
      </label>
      <label className="field"><span>Season</span>
        <select name="season" defaultValue={event?.season ?? "Fall 2026-27"}>{["Fall 2026-27","Spring 2026-27","Non-regatta"].map((item) => <option key={item}>{item}</option>)}</select>
      </label>
      <label className="field"><span>Date</span><input name="event_date" type="date" defaultValue={event?.event_date ?? ""} required /></label>
      <label className="field"><span>Time</span><input name="start_time" defaultValue={event?.start_time ?? "07:00"} required /></label>
      <label className="field"><span>Location</span><input name="location" defaultValue={event?.location ?? "Nathan Benderson Park"} required /></label>
      <label className="field"><span>Description</span><textarea name="description" defaultValue={event?.description ?? ""} /></label>
      <label className="check"><input type="checkbox" name="active" defaultChecked={event?.active ?? true} /> Active</label>
      <SubmitButton>Save event</SubmitButton>
    </form>
  );
}

async function Plans() {
  const plans = await listPlans();
  return (
    <>
      <h1>Memberships</h1>
      <p><Link href="/admin/registrations">Review registrations</Link></p>
      {plans.map((plan) => (
        <form key={plan.id} action={savePlan} className="card" style={{ marginBottom: "0.8rem" }}>
          <input type="hidden" name="id" value={plan.id} />
          <strong>{plan.slug}</strong>
          <label className="field"><span>Name</span><input name="name" defaultValue={plan.name} required /></label>
          <label className="field"><span>Price in dollars</span><input name="price" type="number" defaultValue={plan.price_cents / 100} required /></label>
          <label className="field"><span>Interval label</span><input name="interval_label" defaultValue={plan.interval_label} /></label>
          <label className="field"><span>Description</span><input name="description" defaultValue={plan.description} /></label>
          <label className="check"><input type="checkbox" name="active" defaultChecked={plan.active} /> Active · public price {priceLabel(plan.price_cents, plan.interval_label)}</label>
          <SubmitButton>Save plan</SubmitButton>
        </form>
      ))}
    </>
  );
}

async function Registrations({ query }: { query: Query }) {
  const rows = await listRegistrations();
  const selected = q(query, "id") ? await getRegistration(Number(q(query, "id"))) : null;
  let payload: Record<string, string> = {};
  if (selected) {
    try { payload = JSON.parse(selected.payload) as Record<string, string>; } catch { payload = {}; }
  }
  return (
    <>
      <h1>Registrations</h1>
      <p className="note">These records can include health information. They are visible in the staff portal.</p>
      <table className="admin-table">
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td><Link href={`/admin/registrations?id=${row.id}`}>{row.plan_name}</Link> · {row.status} · {prettyStamp(row.created_at)} {row.sample ? <span className="sample">Sample</span> : null}</td>
              <td>{row.waiver_safe_sport ? "SafeSport" : "No SafeSport"} · {row.waiver_hipaa ? "HIPAA" : "No HIPAA"} · {row.waiver_release ? "Release" : "No release"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {selected ? (
        <div className="card">
          <h2>{selected.plan_name}</h2>
          <form action={updateRegistration}>
            <input type="hidden" name="id" value={selected.id} />
            <label className="field"><span>Status</span>
              <select name="status" defaultValue={selected.status}><option>submitted</option><option>reviewed</option><option>confirmed</option></select>
            </label>
            <SubmitButton>Update status</SubmitButton>
          </form>
          <dl>
            {PAYLOAD.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{payload[key] || "—"}</dd></div>)}
          </dl>
        </div>
      ) : null}
    </>
  );
}

async function Documents({ query }: { query: Query }) {
  const docs = await listDocuments();
  const categories = await listCategories();
  const editing = docs.find((doc) => String(doc.id) === q(query, "edit"));
  return (
    <>
      <h1>Member documents</h1>
      <p className="muted">Public files also appear on Financials. Member files appear in the member portal. Board files appear in the board portal.</p>
      <table className="admin-table">
        <tbody>
          {docs.map((doc) => (
            <tr key={doc.id}>
              <td>{doc.visibility}: {doc.category} / {doc.title}</td>
              <td>
                <Link href={`/admin/documents?edit=${doc.id}`}>Edit</Link>
                <form action={deleteDocument} style={{ display: "inline" }}><input type="hidden" name="id" value={doc.id} /><button type="submit">Remove</button></form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form action={saveDocument} className="card">
        <h2>{editing ? "Edit document" : "Add document"}</h2>
        {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
        <label className="field"><span>Title</span><input name="title" defaultValue={editing?.title ?? ""} required /></label>
        <label className="field"><span>Category</span><input name="category" list="doc-categories" defaultValue={editing?.category ?? "Masters Rowing & Membership"} required /></label>
        <datalist id="doc-categories">{categories.map((category) => <option key={category.name} value={category.name} />)}</datalist>
        <label className="field"><span>Description</span><input name="description" defaultValue={editing?.description ?? ""} /></label>
        <label className="field"><span>Audience</span>
          <select name="visibility" defaultValue={editing?.visibility ?? "member"}><option value="member">member</option><option value="public">public</option><option value="board">board</option></select>
        </label>
        <label className="field"><span>Text</span><textarea name="content_text" defaultValue={editing?.content_text ?? ""} /></label>
        <label className="field"><span>Or upload a PDF or image</span><input name="file" type="file" accept="application/pdf,image/png,image/jpeg,image/webp,text/plain" /></label>
        <SubmitButton>Save document</SubmitButton>
      </form>
    </>
  );
}

async function Store({ query }: { query: Query }) {
  const products = await listProducts();
  const orders = await listOrders();
  const editing = products.find((product) => String(product.id) === q(query, "edit"));
  return (
    <>
      <h1>Crew store</h1>
      <table className="admin-table">
        <tbody>
          {products.map((product) => (
            <tr key={product.id}>
              <td>{product.category}: {product.name} · {dollars(product.price_cents)} · stock {product.inventory}</td>
              <td>
                <Link href={`/admin/store?edit=${product.id}`}>Edit</Link>
                <form action={deleteProduct} style={{ display: "inline" }}><input type="hidden" name="id" value={product.id} /><button type="submit">Delete</button></form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form action={saveProduct} className="card">
        <h2>{editing ? "Edit product" : "Add product"}</h2>
        {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
        <label className="field"><span>Name</span><input name="name" defaultValue={editing?.name ?? ""} required /></label>
        <label className="field"><span>Address</span><input name="slug" defaultValue={editing?.slug ?? ""} required /></label>
        <label className="field"><span>Category</span>
          <select name="category" defaultValue={editing?.category ?? "Accessories"}><option>Accessories</option><option>Clothing</option></select>
        </label>
        <label className="field"><span>Price in dollars</span><input name="price" type="number" defaultValue={editing ? editing.price_cents / 100 : 20} required /></label>
        <label className="field"><span>Inventory</span><input name="inventory" type="number" defaultValue={editing?.inventory ?? 10} required /></label>
        <label className="field"><span>Description</span><input name="description" defaultValue={editing?.description ?? ""} /></label>
        <label className="check"><input type="checkbox" name="active" defaultChecked={editing?.active ?? true} /> Active</label>
        <SubmitButton>Save product</SubmitButton>
      </form>
      <h2>Requests</h2>
      {orders.map((order) => (
        <form key={order.id} action={updateOrder} className="card" style={{ marginBottom: "0.6rem" }}>
          <input type="hidden" name="id" value={order.id} />
          <p>{order.product_name} × {order.quantity} · {order.buyer_name} {order.sample ? <span className="sample">Sample</span> : null}</p>
          <select name="status" defaultValue={order.status}><option>requested</option><option>fulfilled</option><option>cancelled</option></select>
          <SubmitButton>Update request</SubmitButton>
        </form>
      ))}
    </>
  );
}

async function Donations() {
  const funds = await listFunds();
  const gifts = await listDonations();
  return (
    <>
      <h1>Donations</h1>
      {funds.map((fund) => (
        <form key={fund.id} action={saveFund} className="card" style={{ marginBottom: "0.8rem" }}>
          <input type="hidden" name="id" value={fund.id} />
          <label className="field"><span>Name</span><input name="name" defaultValue={fund.name} required /></label>
          <label className="field"><span>Description</span><textarea name="description" defaultValue={fund.description} /></label>
          <label className="field"><span>Goal in dollars</span><input name="goal" type="number" defaultValue={fund.goal_cents / 100} /></label>
          <label className="check"><input type="checkbox" name="active" defaultChecked={fund.active} /> Active</label>
          <SubmitButton>Save fund</SubmitButton>
        </form>
      ))}
      <h2>Pledges</h2>
      <ul>
        {gifts.map((gift) => <li key={gift.id}>{dollars(gift.amount_cents)} · {gift.fund_name} · {gift.donor_name} · {prettyStamp(gift.created_at)} {gift.sample ? <span className="sample">Sample</span> : null}</li>)}
      </ul>
    </>
  );
}

async function Members({ viewerSub, query }: { viewerSub: string; query: Query }) {
  const members = await listMembers();
  const editing = members.find((member) => String(member.id) === q(query, "edit"));
  return (
    <>
      <h1>Members & roles</h1>
      <p className="muted">Staff and admin roles open this portal. Board, staff, and admin roles open the board portal. Member, parent, coach, and board roles use the member library. The first real account becomes the club admin. Sample people use example.com addresses.</p>
      <table className="admin-table">
        <tbody>
          {members.map((member) => (
            <tr key={member.id}>
              <td>{member.display_name} · {member.role} · {member.status} · {member.plan_name || "No plan"} {member.sample ? <span className="sample">Sample</span> : null} {member.viewer_sub === viewerSub ? <span className="sample">You</span> : null}</td>
              <td>
                <Link href={`/admin/members?edit=${member.id}`}>Edit</Link>
                {member.viewer_sub === viewerSub ? null : <form action={deleteMember} style={{ display: "inline" }}><input type="hidden" name="id" value={member.id} /><button type="submit">Remove</button></form>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form action={saveMember} className="card">
        <h2>{editing ? "Edit member" : "Add member"}</h2>
        {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
        <label className="field"><span>Name</span><input name="display_name" defaultValue={editing?.display_name ?? ""} required /></label>
        <label className="field"><span>Email</span><input name="email" type="email" defaultValue={editing?.email ?? ""} /></label>
        <label className="field"><span>Role</span>
          <select name="role" defaultValue={editing?.role ?? "member"}>{["member","parent","coach","board","staff","admin"].map((role) => <option key={role}>{role}</option>)}</select>
        </label>
        <label className="field"><span>Status</span>
          <select name="status" defaultValue={editing?.status ?? "active"}><option>active</option><option>inactive</option></select>
        </label>
        <label className="field"><span>Plan</span><input name="plan_name" defaultValue={editing?.plan_name ?? ""} /></label>
        <label className="field"><span>Waiver</span>
          <select name="waiver_status" defaultValue={editing?.waiver_status ?? "pending"}><option>pending</option><option>complete</option><option>expired</option></select>
        </label>
        <SubmitButton>Save member</SubmitButton>
      </form>
    </>
  );
}

async function Inbox() {
  const rows = await listSubmissions();
  return (
    <>
      <h1>Inbox</h1>
      {rows.map((row) => (
        <article key={row.id} className="card" style={{ marginBottom: "0.7rem" }}>
          <p><strong>{row.kind}</strong> · {row.name || "No name"} · {row.email} {row.read ? "" : "· unread"} {row.sample ? <span className="sample">Sample</span> : null}</p>
          {row.subject ? <p>{row.subject}</p> : null}
          {row.program ? <p>Program: {row.program}</p> : null}
          {row.message ? <p>{row.message}</p> : null}
          <p className="muted">{prettyStamp(row.created_at)}{row.phone ? ` · ${row.phone}` : ""}</p>
          <form action={updateSubmission}>
            <input type="hidden" name="id" value={row.id} />
            <button className="btn-lite" type="submit" name="intent" value="read">Mark read</button>
            <button className="btn-danger" type="submit" name="intent" value="delete">Remove</button>
          </form>
        </article>
      ))}
    </>
  );
}
