import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Banner, ContactForm, Flash, InterestForm, PledgeForm, ProductForm, RegistrationForm } from "@/components/chrome";
import { CalendarView, DocumentBrowser, Hero, PasswordField, SubmitButton } from "@/components/interactive";
import { Markdown } from "@/components/markdown";
import { WaterScene } from "@/components/water-scene";
import { dollars, prettyDay, prettyTime, priceLabel } from "@/lib/format";
import {
  getDocument,
  getFund,
  getPage,
  getPlan,
  getProduct,
  listAlumni,
  listCategories,
  listDocuments,
  listEvents,
  listFunds,
  listHero,
  listPeople,
  listPlans,
  listProducts,
  type PageRow,
} from "@/lib/queries";
import { enterPortal } from "@/server/actions";

type Query = Record<string, string | string[] | undefined>;

function q(query: Query, key: string): string | undefined {
  const value = query[key];
  return Array.isArray(value) ? value[0] : value;
}

const INTEREST = new Set([
  "join/youth/high-school", "join/youth/middle-school", "join/youth/elementary-osprey", "join/youth/elementary-nbp",
  "join/adult/learn-to-row", "join/adult/corporate", "join/adult/erg", "join/alumni", "join/gap-year",
  "join/camps/summer", "join/camps/winter", "join/camps/high-performance", "join/guest", "support/companies",
]);

function crumbs(page: PageRow) {
  const home = { href: "/", label: "Home" };
  if (page.slug.startsWith("join")) return [home, { href: "/join", label: "Join Us" }, { label: page.title }];
  if (page.slug.startsWith("about")) return [home, { href: "/about", label: "About Us" }, { label: page.title }];
  if (page.slug.startsWith("support")) return [home, { href: "/support", label: "Support Us" }, { label: page.title }];
  if (page.slug.startsWith("events")) return [home, { href: "/events", label: "Events" }, { label: page.title }];
  return [home, { label: page.title }];
}

async function Article({ slug, accent, children }: { slug: string; accent?: string; children?: ReactNode }) {
  const page = await getPage(slug);
  if (!page) notFound();
  return (
    <>
      <Banner title={page.title} accent={accent} crumbs={crumbs(page)} />
      <div className="site-wrap page-pad">
        {page.summary ? <p className="lede">{page.summary}</p> : null}
        <Markdown source={page.body} />
        {children}
      </div>
    </>
  );
}

export async function SiteView({ slug, query, canWrite, viewerName, simulated, demoLogin }: { slug: string; query: Query; canWrite: boolean; viewerName: string; simulated: boolean; demoLogin: boolean }) {
  const sent = q(query, "sent");
  const error = q(query, "error");
  const flash = <Flash sent={sent} error={error} />;

  if (slug === "") {
    const [page, slides] = await Promise.all([getPage("home"), listHero(true)]);
    return (
      <>
        <Hero slides={slides.map((slide) => ({ title: slide.title, subtitle: slide.subtitle, kicker: slide.kicker, theme: slide.theme }))} />
        <section className="site-wrap mission">
          <h2 className="section-title">Empowering Lives. One Rower At A Time.</h2>
          {page ? <Markdown source={page.body} /> : null}
          <div className="stats">
            <div className="stat"><strong>16</strong> Florida state championship seasons, 2011–2026</div>
            <div className="stat"><strong>15</strong> Southeast regional championship seasons, 2012–2026</div>
            <div className="stat"><strong>5</strong> Youth national championship seasons</div>
            <div className="stat"><strong>2024</strong> Olympic bronze, Clark Dean ’18, USA men’s eight</div>
          </div>
          <div className="grid-4 programs">
            {[
              ["/join/youth/high-school", "Youth rowing", "High school, middle school, and elementary at Osprey and Nathan Benderson Park."],
              ["/join/adult/masters", "Masters", "Eight plans from $110 a week to $1,350 a year, plus boat storage."],
              ["/join/camps/summer", "Camps", "Summer, winter, and high performance."],
              ["/events/calendar", "Calendar", "Regattas and the rest of the boathouse year."],
            ].map(([href, title, copy]) => (
              <Link key={href} href={href} className="card"><h3>{title}</h3><p className="muted">{copy}</p></Link>
            ))}
          </div>
        </section>
        {flash}
        <ContactForm canWrite={canWrite} />
      </>
    );
  }

  if (slug === "login" || slug === "register" || slug === "reset" || slug === "remind") {
    const page = slug === "login" ? null : await getPage(slug);
    return (
      <>
        <Banner title={slug === "login" ? "Login" : page?.title ?? "Account"} crumbs={[{ href: "/", label: "Home" }, { label: slug === "login" ? "Login" : page?.title ?? "Account" }]} />
        <div className="site-wrap page-pad">
          {flash}
          {slug === "login" ? (
            <div className="card login-card">
              <h2>Log in</h2>
              {simulated && !demoLogin ? <p className="note">This preview shows a simulated viewer named {viewerName}. Nothing verified that name.</p> : null}
              {demoLogin ? (
                <>
                  <p>Log in with a demo club account. The session is stored in this browser and does not need a Grok Build sign-in header. The password box is not submitted or stored.</p>
                  <p>Demo admin opens the member portal, the board portal, and the staff portal. Demo board member opens the member portal and the board portal. Demo member opens the member portal only.</p>
                  <form action={enterPortal}>
                    <input type="hidden" name="next" value={q(query, "next") ?? "/member/documents"} />
                    <label className="field">
                      <span>Account</span>
                      <select name="account" defaultValue="admin">
                        <option value="admin">Demo admin</option>
                        <option value="board">Demo board member</option>
                        <option value="member">Demo member</option>
                      </select>
                    </label>
                    <PasswordField />
                    <SubmitButton pending="Opening…">Log in</SubmitButton>
                  </form>
                </>
              ) : canWrite ? (
                <>
                  <p>You are signed in as {viewerName}. Log in opens the member portal when the club directory includes this account. Board, staff, and admin roles also open the board portal. Staff and admin roles open the staff portal.</p>
                  <form action={enterPortal}>
                    <input type="hidden" name="next" value={q(query, "next") ?? "/member/documents"} />
                    <label className="field"><span>Username</span><input name="username" defaultValue={viewerName} readOnly /></label>
                    <PasswordField />
                    <label className="check"><input type="checkbox" /> Remember me</label>
                    <SubmitButton pending="Opening…">Log in</SubmitButton>
                  </form>
                </>
              ) : <p>The member portal opens when this app recognizes a signed-in viewer and the club directory includes that account.</p>}
              <p><Link href="/register">Register</Link> · <Link href="/remind">Remind username</Link> · <Link href="/reset">Reset access</Link></p>
              <p className="muted"><Link href="/board">Board Portal</Link></p>
            </div>
          ) : page ? <Markdown source={page.body} /> : null}
        </div>
      </>
    );
  }

  if (slug === "join/adult/masters") {
    const plans = await listPlans(true);
    return (
      <Article slug={slug} accent="Memberships">
        <p><Link href="/member/documents">Click here to see our Membership Handbook and more.</Link></p>
        <div style={{ position: "relative", height: 280, borderRadius: 16, overflow: "hidden", margin: "1rem 0" }}><WaterScene theme="harbor" /></div>
        <div className="grid-4">
          {plans.map((plan) => (
            <article key={plan.id} className="plan">
              <h3>{plan.name}</h3>
              <p className="price">{priceLabel(plan.price_cents, plan.interval_label)}</p>
              <p>{plan.description}</p>
              <Link className="btn-rose" href={`/join/adult/masters/${plan.slug}/sign-up`}>Sign up</Link>
            </article>
          ))}
        </div>
      </Article>
    );
  }

  const signup = /^join\/adult\/masters\/([^/]+)\/sign-up$/.exec(slug);
  if (signup) {
    const plan = await getPlan(signup[1]);
    if (!plan) notFound();
    return (
      <>
        <Banner title={`${plan.name} registration`} crumbs={[{ href: "/", label: "Home" }, { href: "/join", label: "Join Us" }, { href: "/join/adult/masters", label: "Masters" }, { label: "Sign up" }]} />
        <div className="site-wrap page-pad">
          {flash}
          {q(query, "received") ? <p className="flash ok">Registration received. The club will follow up about dues. No payment was processed.</p> : null}
          <p className="price">{priceLabel(plan.price_cents, plan.interval_label)}</p>
          {!plan.active ? <p>This plan is not currently open.</p> : q(query, "received") ? null : <RegistrationForm planSlug={plan.slug} canWrite={canWrite} />}
        </div>
      </>
    );
  }

  if (slug === "store" || slug === "store/accessories" || slug === "store/clothing") {
    const category = slug.endsWith("accessories") ? "Accessories" : slug.endsWith("clothing") ? "Clothing" : undefined;
    const products = await listProducts(category, true);
    return (
      <Article slug={slug === "store" ? "store" : "store"}>
        <p><Link href="/store/accessories">Accessories</Link> · <Link href="/store/clothing">Clothing</Link></p>
        <div className="grid-4">
          {products.map((product) => (
            <Link key={product.id} href={`/store/item/${product.slug}`} className="product">
              <h3>{product.name}</h3>
              <p className="price">{dollars(product.price_cents)}</p>
              <p className="muted">{product.category} · {product.inventory} in stock</p>
            </Link>
          ))}
        </div>
      </Article>
    );
  }

  const item = /^store\/item\/([^/]+)$/.exec(slug);
  if (item) {
    const product = await getProduct(item[1]);
    if (!product) notFound();
    return (
      <>
        <Banner title={product.name} crumbs={[{ href: "/", label: "Home" }, { href: "/store", label: "Crew Store" }, { label: product.name }]} />
        <div className="site-wrap page-pad grid-2">
          {flash}
          <div>
            <p className="price">{dollars(product.price_cents)}</p>
            <p>{product.description}</p>
            <p className="muted">{product.inventory} in stock</p>
          </div>
          {product.active ? <ProductForm slug={product.slug} canWrite={canWrite} inventory={product.inventory} /> : <p>This item is hidden.</p>}
        </div>
      </>
    );
  }

  if (slug === "about/financials" || slug === "documents") {
    const docs = await listDocuments("public");
    const categories = (await listCategories("public")).map((category) => category.name);
    return (
      <Article slug={slug === "documents" ? "documents" : "about/financials"} accent={slug === "about/financials" ? undefined : undefined}>
        {flash}
        <h2>{slug === "about/financials" ? "Financial & governance information" : "Public documents"}</h2>
        <DocumentBrowser
          docs={docs.map((doc) => ({ id: doc.id, title: doc.title, category: doc.category, description: doc.description, createdAt: String(doc.created_at), sortOrder: doc.sort_order, kind: "PDF document" }))}
          categories={categories}
          viewBase="/documents"
        />
      </Article>
    );
  }

  const docMatch = /^documents\/(\d+)$/.exec(slug);
  if (docMatch) {
    const doc = await getDocument(Number(docMatch[1]));
    if (!doc || doc.visibility !== "public") {
      return (
        <Article slug="documents">
          <p>That file is in the <Link href="/login?next=/member/documents">member portal</Link>.</p>
        </Article>
      );
    }
    return (
      <>
        <Banner title={doc.title} crumbs={[{ href: "/", label: "Home" }, { href: "/documents", label: "Documents" }, { label: doc.title }]} />
        <div className="site-wrap page-pad">
          <p><a className="btn-navy" href={`/api/documents/${doc.id}`}>Download</a></p>
          <article className="card"><pre style={{ whiteSpace: "pre-wrap" }}>{doc.content_text}</pre></article>
        </div>
      </>
    );
  }

  if (slug === "about/coaches" || slug === "about/staff" || slug === "about/board") {
    const group = slug.endsWith("coaches") ? "coach" : slug.endsWith("staff") ? "staff" : "board";
    const people = await listPeople(group, true);
    return (
      <Article slug={slug}>
        <div className="grid-2">
          {people.map((person) => (
            <article key={person.id} className="person">
              <div className="monogram" aria-hidden="true">{person.name.slice(0, 1)}</div>
              <div>
                <h3>{person.name}</h3>
                <p className="muted">{person.role_title}</p>
                <p>{person.bio}</p>
              </div>
            </article>
          ))}
        </div>
      </Article>
    );
  }

  if (slug === "about/impact/alumni" || slug === "about/impact/classes") {
    const years = await listAlumni();
    return (
      <Article slug={slug}>
        <div className="grid-2">
          {years.map((year) => (
            <article key={year.year} className="card"><h3>{year.year}</h3><p>{year.summary}</p></article>
          ))}
        </div>
      </Article>
    );
  }

  if (slug === "events/calendar") {
    const events = await listEvents(true);
    const todayIso = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const upcoming = events.find((event) => event.event_date >= todayIso) ?? events[0];
    const [year, month, day] = (upcoming?.event_date ?? todayIso).split("-").map(Number);
    return (
      <Article slug={slug} accent="Calendar">
        <CalendarView
          initialYear={year}
          initialMonth={month}
          initialDay={day}
          events={events.map((event) => ({
            id: event.id,
            title: `${event.title} · ${event.squad}`,
            date: event.event_date,
            time: prettyTime(event.start_time),
            squad: event.squad,
            season: event.season,
            kind: event.kind,
          }))}
        />
      </Article>
    );
  }

  if (slug === "events" || slug === "events/regattas" || slug === "events/regattas/fall" || slug === "events/regattas/spring" || slug === "events/other") {
    const events = (await listEvents(true)).filter((event) => {
      if (slug === "events/other") return event.kind === "other";
      if (slug === "events/regattas/fall") return event.kind === "regatta" && event.season.startsWith("Fall");
      if (slug === "events/regattas/spring") return event.kind === "regatta" && event.season.startsWith("Spring");
      if (slug === "events/regattas") return event.kind === "regatta";
      return true;
    });
    const squads = ["High School", "Middle School", "Elementary", "Masters"];
    return (
      <Article slug={slug}>
        {slug === "events" ? <p><Link href="/events/regattas/fall">Fall</Link> · <Link href="/events/regattas/spring">Spring</Link> · <Link href="/events/other">Non-regatta</Link> · <Link href="/events/calendar">Calendar</Link></p> : null}
        {(slug.startsWith("events/regattas") ? squads : ["All"]).map((squad) => {
          const rows = events.filter((event) => squad === "All" || event.squad === squad);
          if (slug === "events") return null;
          return (
            <section key={squad}>
              <h3>{squad === "All" ? "Schedule" : squad}</h3>
              {rows.length === 0 ? <p className="muted">No events posted.</p> : (
                <ul>
                  {rows.map((event) => <li key={event.id}><strong>{prettyDay(event.event_date)}</strong> · {prettyTime(event.start_time)} · {event.title} · {event.location}</li>)}
                </ul>
              )}
            </section>
          );
        })}
        {slug === "events" ? (
          <ul>
            {events.slice(0, 8).map((event) => <li key={event.id}>{prettyDay(event.event_date)} · {event.title} · {event.squad}</li>)}
          </ul>
        ) : null}
      </Article>
    );
  }

  if (slug === "support/donate") {
    const funds = await listFunds(true);
    return (
      <Article slug={slug}>
        <div className="grid-3">
          {funds.map((fund) => (
            <Link key={fund.id} href={`/support/donate/${fund.slug}`} className="card">
              <h3>{fund.name}</h3>
              <p>{fund.description}</p>
            </Link>
          ))}
        </div>
      </Article>
    );
  }

  const fundMatch = /^support\/donate\/([^/]+)$/.exec(slug);
  if (fundMatch) {
    const fund = await getFund(fundMatch[1]);
    if (!fund) notFound();
    const pageSlug = `support/donate/${fund.slug}`;
    return (
      <Article slug={pageSlug}>
        {flash}
        <PledgeForm fund={fund.slug} canWrite={canWrite} />
      </Article>
    );
  }

  const page = await getPage(slug);
  if (!page) notFound();
  const accent = slug === "events/calendar" ? "Calendar" : undefined;
  return (
    <Article slug={slug} accent={accent}>
      {flash}
      {INTEREST.has(slug) ? <InterestForm program={page.title} slug={slug} canWrite={canWrite} /> : null}
    </Article>
  );
}
