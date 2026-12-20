import Link from "next/link";
import { lookupAccess } from "@/lib/access";
import { BRAND, setting } from "@/lib/brand";
import { portalMode } from "@/lib/portal";
import { getSettings } from "@/lib/queries";
import { currentViewer } from "@/lib/viewer";
import { pledgeGift, requestInterest, requestProduct, sendContact, sendNewsletter, submitRegistration } from "@/server/actions";
import { MainNav, SubmitButton } from "@/components/interactive";

export async function SiteHeader() {
  const settings = await getSettings();
  const mode = await portalMode();
  const viewer = await currentViewer();
  const access = viewer.verified ? await lookupAccess(viewer) : null;
  const phone = setting(settings, "phone", BRAND.phone);
  const email = setting(settings, "email", BRAND.email);
  return (
    <header>
      <div className="utility">
        <div className="utility-row">
          <div className="utility-links">
            <span>{setting(settings, "top_address", BRAND.topAddress)}</span>
            <a href={BRAND.phoneHref}>{phone}</a>
            <a href={`mailto:${email}`}>{email}</a>
          </div>
          <div className="socials">
            <a href={setting(settings, "facebook", BRAND.facebook)} aria-label="Facebook" target="_blank" rel="noreferrer">f</a>
            <a href={setting(settings, "twitter", BRAND.twitter)} aria-label="Twitter" target="_blank" rel="noreferrer">𝕏</a>
            <a href={setting(settings, "instagram", BRAND.instagram)} aria-label="Instagram" target="_blank" rel="noreferrer">◎</a>
          </div>
        </div>
      </div>
      <div className="nav-bar">
        <div className="site-wrap nav-row">
          <Link href="/"><img className="logo" src="/brand/logo.png" alt="Sarasota Crew — Empowering Lives. One Rower At A Time." /></Link>
          <MainNav mode={mode} canBoard={access?.board === true} />
        </div>
      </div>
    </header>
  );
}

export async function SiteFooter({ canWrite }: { canWrite: boolean }) {
  const settings = await getSettings();
  const email = setting(settings, "email", BRAND.email);
  return (
    <footer className="footer">
      <div className="site-wrap footer-grid">
        <div>
          <img src="/brand/logo.png" alt="" style={{ height: 58, background: "white", borderRadius: 8, padding: 6 }} />
          <p>{setting(settings, "tagline", BRAND.tagline)}</p>
          <p>Boathouse: {setting(settings, "top_address", BRAND.topAddress)}</p>
          <p>Mail: {setting(settings, "mailing_address", BRAND.mailingAddress)}</p>
          <p><a href={`mailto:${email}`}>{email}</a></p>
        </div>
        <div>
          <h2>Quick links</h2>
          <p><Link href="/rowing/about">About rowing</Link></p>
          <p><Link href="/rowing/glossary">Glossary</Link></p>
          <p><Link href="/documents">Documents</Link></p>
          <p><Link href="/support/donate">Donate</Link></p>
          <p><Link href="/store">Our store</Link></p>
        </div>
        <div>
          <h2>Jump to</h2>
          <p><Link href="/join">Join</Link></p>
          <p><Link href="/join/adult/masters">Masters</Link></p>
          <p><Link href="/events/calendar">Calendar</Link></p>
          <p><Link href="/about/financials">Financials</Link></p>
          <p><Link href="/#contact">Contact</Link></p>
          <p><Link href="/admin">Staff admin</Link></p>
          <p><Link href="/board">Board Portal</Link></p>
        </div>
        {canWrite ? <NewsletterForm /> : <p>Newsletter signup opens for a signed-in viewer.</p>}
      </div>
      <div className="site-wrap fine">
        <span>© {new Date().getFullYear()} Sarasota Crew</span>
        <span>
          <Link href="/legal/privacy">Privacy</Link> · <Link href="/legal/terms">Terms</Link> · <a href={BRAND.consumer} target="_blank" rel="noreferrer">Florida consumer help</a>
        </span>
      </div>
    </footer>
  );
}

export function Banner({ title, accent, crumbs }: { title: string; accent?: string; crumbs: { href?: string; label: string }[] }) {
  const index = accent ? title.lastIndexOf(accent) : -1;
  return (
    <div className="banner">
      <div className="site-wrap banner-row">
        <h1>
          {index >= 0 ? (
            <>
              {title.slice(0, index)}
              <span className="accent">{accent}</span>
              {title.slice(index + (accent?.length ?? 0))}
            </>
          ) : title}
        </h1>
        <nav className="crumbs" aria-label="Breadcrumb">
          {crumbs.map((crumb, crumbIndex) => (
            <span key={`${crumb.label}-${crumbIndex}`}>
              {crumbIndex === 0 ? "" : " / "}
              {crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : crumb.label}
            </span>
          ))}
        </nav>
      </div>
    </div>
  );
}

export function Flash({ sent, error, saved }: { sent?: string; error?: string; saved?: string }) {
  if (saved || sent) return <p className="flash ok" role="status">{sent ? "Received. The club will follow up. No payment was taken." : "Saved."}</p>;
  if (!error) return null;
  const text =
    error === "auth"
      ? "A signed-in viewer is required for that action."
      : error === "role"
        ? "That action is limited to club staff and admins in the directory."
        : error === "origin"
          ? "That request was blocked."
          : error;
  return <p className="flash bad" role="alert">{text.slice(0, 180)}</p>;
}

export function ContactForm({ canWrite }: { canWrite: boolean }) {
  return (
    <section id="contact" className="page-pad">
      <div className="site-wrap grid-2">
        <div>
          <h2 className="section-title">Contact us</h2>
          <p>The boathouse and program home is 4000 Sarasota Crew Way, Osprey. Mail for the club goes to 343 Palmetto Ave, Osprey, FL 34229. Racing and most daily training use the course at Nathan Benderson Park.</p>
          <p><a href={BRAND.phoneHref}>{BRAND.phone}</a><br /><a href={`mailto:${BRAND.email}`}>{BRAND.email}</a></p>
        </div>
        {canWrite ? (
          <form action={sendContact} className="card">
            <input className="sr-only" style={{ position: "absolute", left: "-9999px" }} tabIndex={-1} autoComplete="off" name="company_website" aria-hidden="true" />
            <label className="field"><span>Name</span><input name="name" required /></label>
            <label className="field"><span>Subject</span><input name="subject" required /></label>
            <label className="field"><span>Email</span><input name="email" type="email" required /></label>
            <label className="field"><span>Phone</span><input name="phone" /></label>
            <label className="field"><span>Message</span><textarea name="message" required /></label>
            <SubmitButton>Send</SubmitButton>
          </form>
        ) : <p className="note">The contact form opens when this app recognizes a signed-in viewer.</p>}
      </div>
    </section>
  );
}

export function NewsletterForm() {
  return (
    <form action={sendNewsletter}>
      <h2>Newsletter</h2>
      <p>Season notes from the boathouse. No separate mailing account is created.</p>
      <input className="sr-only" style={{ position: "absolute", left: "-9999px" }} tabIndex={-1} autoComplete="off" name="company_website" aria-hidden="true" />
      <label className="field"><span>Email</span><input name="email" type="email" required /></label>
      <SubmitButton>Sign up</SubmitButton>
    </form>
  );
}

export function InterestForm({ program, slug, canWrite }: { program: string; slug: string; canWrite: boolean }) {
  if (!canWrite) return <p className="note">Request a spot when this app recognizes a signed-in viewer.</p>;
  return (
    <form action={requestInterest} className="card" style={{ marginTop: "1.2rem" }}>
      <h3>Request a spot</h3>
      <input type="hidden" name="program" value={program} />
      <input type="hidden" name="return_slug" value={slug} />
      <div className="form-grid two">
        <label className="field"><span>Name</span><input name="name" required /></label>
        <label className="field"><span>Email</span><input name="email" type="email" required /></label>
        <label className="field"><span>Phone</span><input name="phone" /></label>
      </div>
      <label className="field"><span>Note</span><textarea name="message" /></label>
      <SubmitButton>Send request</SubmitButton>
    </form>
  );
}

export function ProductForm({ slug, canWrite, inventory }: { slug: string; canWrite: boolean; inventory: number }) {
  if (!canWrite) return <p className="note">Item requests open when this app recognizes a signed-in viewer.</p>;
  if (inventory < 1) return <p>Out of stock.</p>;
  return (
    <form action={requestProduct} className="card">
      <input type="hidden" name="slug" value={slug} />
      <p className="muted">This records a request and holds inventory. It does not charge a card.</p>
      <label className="field"><span>Name</span><input name="name" required /></label>
      <label className="field"><span>Email</span><input name="email" type="email" required /></label>
      <label className="field"><span>Quantity</span><input name="quantity" type="number" min={1} max={Math.min(10, inventory)} defaultValue={1} /></label>
      <SubmitButton>Request item</SubmitButton>
    </form>
  );
}

export function PledgeForm({ fund, canWrite }: { fund: string; canWrite: boolean }) {
  if (!canWrite) return <p className="note">Pledges open when this app recognizes a signed-in viewer.</p>;
  return (
    <form action={pledgeGift} className="card">
      <input type="hidden" name="fund" value={fund} />
      <p className="muted">This records a pledge. It does not charge a card.</p>
      <label className="field"><span>Amount in dollars</span><input name="amount" type="number" min={1} defaultValue={50} required /></label>
      <label className="field"><span>Name</span><input name="name" required /></label>
      <label className="field"><span>Email</span><input name="email" type="email" required /></label>
      <label className="field"><span>Note</span><textarea name="note" /></label>
      <SubmitButton>Record pledge</SubmitButton>
    </form>
  );
}

const SELECTS: Record<string, string[]> = {
  gender: ["", "Female", "Male", "Unspecified", "Prefer not to say"],
  shirt: ["", "YS", "YM", "YL", "XS", "S", "M", "L", "XL", "XXL"],
  heard: ["", "Friend", "Website", "Regatta", "School", "Other"],
  physician: ["", "Yes", "No"],
  country: ["United States", "Canada", "Mexico", "Other"],
};

const GROUPS: { title: string; fields: [string, string, boolean][] }[] = [
  { title: "Athlete", fields: [
    ["athleteFirst", "First name", true], ["athleteLast", "Last name", true], ["email", "Email", true],
    ["address", "Address", true], ["address2", "Address 2", false], ["city", "City", true],
    ["country", "Country", true], ["state", "State", true], ["postal", "Postal code", true],
    ["mobile", "Mobile phone", true], ["accountName", "Account name (email)", false],
    ["gender", "Gender", false], ["dob", "Date of birth", false], ["shirt", "Shirt size", false], ["heard", "How did you hear about us", false],
  ]},
  { title: "Parent or guardian", fields: [
    ["motherFirst", "Mother first name", false], ["motherLast", "Mother last name", false], ["motherPhone", "Mother phone", false], ["motherEmail", "Mother email", false],
    ["fatherFirst", "Father first name", false], ["fatherLast", "Father last name", false], ["fatherPhone", "Father phone", false], ["fatherEmail", "Father email", false],
  ]},
  { title: "Medical", fields: [
    ["medications", "Medications", false], ["surgeries", "Surgeries", false], ["chronic", "Chronic illness", false],
    ["physician", "Under a physician's care", false], ["tetanus", "Tetanus date", false], ["insurance", "Insurance company", false], ["policy", "Policy number", false],
  ]},
];

export function RegistrationForm({ planSlug, canWrite }: { planSlug: string; canWrite: boolean }) {
  if (!canWrite) return <p className="note">Registration opens when this app recognizes a signed-in viewer.</p>;
  return (
    <form action={submitRegistration} className="card">
      <input type="hidden" name="plan_slug" value={planSlug} />
      <p className="muted">The registrar confirms dues after this form arrives. No card is charged.</p>
      {GROUPS.map((group) => (
        <fieldset key={group.title} style={{ border: 0, padding: 0, margin: "0 0 1rem" }}>
          <legend style={{ fontFamily: "var(--font-poppins), sans-serif", color: "var(--heading)", fontSize: "1.2rem" }}>{group.title}</legend>
          <div className="form-grid two">
            {group.fields.map(([name, label, required]) => (
              <label key={name} className="field">
                <span>{label}{required ? " *" : ""}</span>
                {SELECTS[name] ? (
                  <select name={name} defaultValue={name === "country" ? "United States" : ""} required={required}>
                    {SELECTS[name].map((option) => <option key={option || "blank"} value={option}>{option || "Select"}</option>)}
                  </select>
                ) : (
                  <input name={name} type={name === "dob" || name === "tetanus" ? "date" : name.toLowerCase().includes("email") ? "email" : "text"} required={required} />
                )}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="checks">
        <label className="check"><input type="checkbox" name="safe_sport" required /> I acknowledge the club's SafeSport expectations.</label>
        <label className="check"><input type="checkbox" name="hipaa" required /> I acknowledge the HIPAA notice for health information shared with the club.</label>
        <label className="check"><input type="checkbox" name="release" required /> I agree to the release and hold harmless, the <Link href="/legal/privacy">privacy policy</Link>, and the <Link href="/legal/terms">terms</Link>.</label>
      </div>
      <SubmitButton pending="Sending…">Submit registration</SubmitButton>
    </form>
  );
}
