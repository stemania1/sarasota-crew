"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { isCurrent, NAV, type NavItem } from "@/lib/nav";
import { leavePortal } from "@/server/actions";
import { WaterScene } from "@/components/water-scene";

export function SubmitButton({ children, pending = "Saving…" }: { children: string; pending?: string }) {
  const { pending: busy } = useFormStatus();
  return (
    <button className="btn-rose" type="submit" disabled={busy}>
      {busy ? pending : children}
    </button>
  );
}

export function PasswordField() {
  const [show, setShow] = useState(false);
  const [value, setValue] = useState("");
  return (
    <label className="field">
      <span>Password</span>
      <div style={{ display: "flex", gap: "0.4rem" }}>
        <input
          type={show ? "text" : "password"}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          autoComplete="off"
          aria-describedby="password-help"
        />
        <button type="button" className="btn-lite" onClick={() => setShow((current) => !current)}>
          {show ? "Hide" : "Show"}
        </button>
      </div>
      <small id="password-help" className="muted">
        Nothing typed here is sent or stored.
      </small>
    </label>
  );
}

function Menu({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <ul className="menu-root">
      {items.map((item) => (
        <li key={item.label} className={item.children ? "has-sub" : ""}>
          <Link href={item.href} className={isCurrent(pathname, item.href) ? "active" : ""}>
            {item.label}
            {item.children ? <span aria-hidden="true">▾</span> : null}
          </Link>
          {item.children ? <Sub items={item.children} /> : null}
        </li>
      ))}
    </ul>
  );
}

function Sub({ items }: { items: NavItem[] }) {
  return (
    <ul className="menu-sub">
      {items.map((item) => (
        <li key={item.label} className={item.children ? "has-sub" : ""}>
          <Link href={item.href}>{item.label}</Link>
          {item.children ? <Sub items={item.children} /> : null}
        </li>
      ))}
    </ul>
  );
}

function flatten(items: NavItem[], depth = 0): { href: string; label: string; depth: number }[] {
  return items.flatMap((item) => [
    { href: item.href, label: item.label, depth },
    ...(item.children ? flatten(item.children, depth + 1) : []),
  ]);
}

export function MainNav({ mode, canBoard = false }: { mode: "member" | "guest"; canBoard?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const links = useMemo(() => flatten(NAV), []);
  useEffect(() => setOpen(false), [pathname]);
  return (
    <div className="nav-tools">
      <div className="desktop-nav">
        <Menu items={NAV} />
        {canBoard ? (
          <Link href="/board" className={pathname === "/board" || pathname.startsWith("/board/") ? "nav-text active" : "nav-text"}>Board</Link>
        ) : null}
        {mode === "member" ? (
          <form action={leavePortal}>
            <button className="logout-btn" type="submit">Logout</button>
          </form>
        ) : (
          <Link href="/login" className={pathname === "/login" ? "nav-text active" : "nav-text"}>Login</Link>
        )}
      </div>
      <button className="menu-toggle" type="button" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        Menu
      </button>
      {open ? (
        <div className="mobile-nav">
          {links.map((link) => (
            <Link key={`${link.href}-${link.label}`} href={link.href} style={{ paddingLeft: `${link.depth * 0.8}rem` }}>
              {link.label}
            </Link>
          ))}
          {canBoard ? <Link href="/board">Board portal</Link> : null}
          {mode === "member" ? (
            <form action={leavePortal}><button type="submit">Logout</button></form>
          ) : (
            <Link href="/login">Login</Link>
          )}
        </div>
      ) : null}
    </div>
  );
}

export type Slide = { title: string; subtitle: string; kicker: string; theme: string };

export function Hero({ slides }: { slides: Slide[] }) {
  const [index, setIndex] = useState(0);
  const count = slides.length || 1;
  useEffect(() => {
    if (slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % slides.length), 7000);
    return () => window.clearInterval(timer);
  }, [slides.length]);
  const slide = slides[index] ?? { title: "Sarasota Crew", subtitle: "Empowering Lives. One Rower At A Time.", kicker: "", theme: "harbor" };
  const move = (delta: number) => setIndex((current) => (current + delta + count) % count);
  return (
    <section className="hero" aria-roledescription="carousel" aria-label="Championship highlights">
      <WaterScene theme={slide.theme} />
      <div className="hero-copy">
        {slide.kicker ? <div className="kicker">{slide.kicker}</div> : null}
        <h1>{slide.title}</h1>
        <p>{slide.subtitle}</p>
      </div>
      {slides.length > 1 ? (
        <>
          <button className="hero-arrow prev" type="button" aria-label="Previous slide" onClick={() => move(-1)}>‹</button>
          <button className="hero-arrow next" type="button" aria-label="Next slide" onClick={() => move(1)}>›</button>
          <div className="hero-dots">
            {slides.map((item, dot) => (
              <button key={item.title} type="button" aria-label={`Show ${item.title}`} aria-current={dot === index} onClick={() => setIndex(dot)} />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

export type CalEvent = {
  id: number;
  title: string;
  date: string;
  time: string;
  squad: string;
  season: string;
  kind: string;
};

function monthMatrix(year: number, month: number) {
  const first = new Date(year, month - 1, 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

function iso(day: Date) {
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
}

export function CalendarView({ events, initialYear, initialMonth, initialDay = 1 }: { events: CalEvent[]; initialYear: number; initialMonth: number; initialDay?: number }) {
  const [cursor, setCursor] = useState(new Date(initialYear, initialMonth - 1, initialDay));
  const [mode, setMode] = useState<"month" | "week">("month");
  const [squad, setSquad] = useState("All");
  const squads = ["All", ...Array.from(new Set(events.map((event) => event.squad).filter((name) => name && name !== "All")))];
  const visible = events.filter((event) => squad === "All" || event.squad === squad);
  const year = cursor.getFullYear();
  const month = cursor.getMonth() + 1;
  const days = monthMatrix(year, month);
  const weekStart = new Date(cursor);
  weekStart.setDate(cursor.getDate() - cursor.getDay());
  const week = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart);
    day.setDate(weekStart.getDate() + index);
    return day;
  });
  const hrefFor = (event: CalEvent) => {
    if (event.kind !== "regatta") return "/events/other";
    return event.season.startsWith("Spring") ? "/events/regattas/spring" : "/events/regattas/fall";
  };
  return (
    <div className="calendar">
      <div className="cal-tools">
        <div style={{ display: "flex", gap: "0.4rem" }}>
          <button type="button" aria-pressed={mode === "month"} onClick={() => setMode("month")}>Monthly View</button>
          <button type="button" aria-pressed={mode === "week"} onClick={() => setMode("week")}>Weekly View</button>
        </div>
        <label>
          Squad{" "}
          <select value={squad} onChange={(event) => setSquad(event.target.value)} aria-label="Filter by squad">
            {squads.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
      </div>
      <div className="cal-head">
        <button type="button" aria-label="Previous" onClick={() => setCursor(mode === "week" ? new Date(year, month - 1, cursor.getDate() - 7) : new Date(year, month - 2, 1))}>«</button>
        <div style={{ display: "flex", gap: "0.4rem" }}>
          <select aria-label="Month" value={month} onChange={(event) => setCursor(new Date(year, Number(event.target.value) - 1, 1))}>
            {["January","February","March","April","May","June","July","August","September","October","November","December"].map((name, index) => (
              <option key={name} value={index + 1}>{name}</option>
            ))}
          </select>
          <select aria-label="Year" value={year} onChange={(event) => setCursor(new Date(Number(event.target.value), month - 1, 1))}>
            {[2026, 2027, 2028].map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        <button type="button" aria-label="Next" onClick={() => setCursor(mode === "week" ? new Date(year, month - 1, cursor.getDate() + 7) : new Date(year, month, 1))}>»</button>
      </div>
      {mode === "month" ? (
        <div className="cal-grid">
          {["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"].map((name) => <div key={name} className="cal-dow">{name}</div>)}
          {days.map((day) => {
            const key = iso(day);
            const items = visible.filter((event) => event.date === key);
            return (
              <div key={key} className="cal-day" style={{ opacity: day.getMonth() === month - 1 ? 1 : 0.45 }}>
                <strong>{day.getDate()}</strong>
                {items.map((event) => (
                  <a key={event.id} className="pill" href={hrefFor(event)}>{event.title} ({event.time})</a>
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="week-grid">
          {week.map((day) => {
            const key = iso(day);
            const items = visible.filter((event) => event.date === key);
            return (
              <div key={key}>
                <strong>{day.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</strong>
                {items.length === 0 ? <p className="muted">No events</p> : items.map((event) => (
                  <a key={event.id} className="pill" href={hrefFor(event)}>{event.title} ({event.time})</a>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export type DocItem = {
  id: number;
  title: string;
  category: string;
  description: string;
  createdAt: string;
  sortOrder: number;
  kind: string;
};

export function DocumentBrowser({
  docs,
  categories,
  viewBase,
}: {
  docs: DocItem[];
  categories: string[];
  viewBase: string;
}) {
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [sort, setSort] = useState<"order" | "title" | "date">("order");
  const [dir, setDir] = useState<"asc" | "desc">("asc");
  const [category, setCategory] = useState("All");
  const filtered = docs.filter((doc) => category === "All" || doc.category === category);
  const sorted = [...filtered].sort((a, b) => {
    const factor = dir === "asc" ? 1 : -1;
    if (sort === "title") return a.title.localeCompare(b.title) * factor;
    if (sort === "date") return a.createdAt.localeCompare(b.createdAt) * factor;
    return (a.sortOrder - b.sortOrder) * factor;
  });
  const groups = (category === "All" ? categories : [category]).map((name) => ({
    name,
    docs: sorted.filter((doc) => doc.category === name),
  }));
  return (
    <div>
      <div className="toolbar">
        <button className="switch" type="button" aria-pressed={layout === "list"} aria-label={layout === "list" ? "Show grid" : "Show list"} onClick={() => setLayout((current) => current === "grid" ? "list" : "grid")}>
          <i />
          <span className="switch-label">{layout === "list" ? "List" : "Grid"}</span>
        </button>
        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
          <select aria-label="Category" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option>All</option>
            {categories.map((item) => <option key={item}>{item}</option>)}
          </select>
          <select aria-label="Sort" value={sort} onChange={(event) => setSort(event.target.value as "order" | "title" | "date")}>
            <option value="order">Ordering</option>
            <option value="title">Title</option>
            <option value="date">Date</option>
          </select>
          <button type="button" className="btn-lite" onClick={() => setDir((current) => current === "asc" ? "desc" : "asc")}>{dir === "asc" ? "ASC" : "DESC"}</button>
        </div>
      </div>
      {groups.map((group) => (
        <section key={group.name}>
          <h2 className="folder">📁 {group.name}</h2>
          {group.docs.length === 0 ? <p className="muted">No documents in this folder.</p> : null}
          {layout === "grid" ? (
            <div className="doc-grid gallery">
              {group.docs.map((doc) => (
                <article key={doc.id} className="doc-card">
                  <strong>{doc.title}</strong>
                  <div className="muted">{doc.kind}</div>
                  <div className="thumb"><span>{doc.title}</span></div>
                  <div className="doc-actions">
                    <a className="btn-navy" href={`/api/documents/${doc.id}`}>Download</a>
                    <a className="btn-lite" href={`${viewBase}/${doc.id}`}>View</a>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div>
              {group.docs.map((doc) => (
                <div key={doc.id} className="list-row">
                  <div>
                    <strong>{doc.title}</strong>
                    <div className="muted">{doc.kind} · {doc.description}</div>
                  </div>
                  <div className="doc-actions">
                    <a className="btn-navy" href={`/api/documents/${doc.id}`}>Download</a>
                    <a className="btn-lite" href={`${viewBase}/${doc.id}`}>View</a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
