import { redirect } from "next/navigation";
import { Banner, Flash } from "@/components/chrome";
import { SubmitButton } from "@/components/interactive";
import { lookupAccess } from "@/lib/access";
import { sql } from "@/lib/db";
import { prettyStamp } from "@/lib/format";
import { portalMode } from "@/lib/portal";
import { registrationsFor } from "@/lib/queries";
import { updateProfile } from "@/server/actions";
import { currentViewer, viewerLabel } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await currentViewer();
  const mode = await portalMode();
  const access = viewer.verified ? await lookupAccess(viewer) : null;
  if (!viewer.verified || !access?.member || !access.row || mode !== "member") redirect("/login?next=/member/profile");
  const profile = access.row;
  const registrations = await registrationsFor(viewer.sub);
  const query = await searchParams;
  const error = typeof query.error === "string" ? query.error : undefined;
  const saved = typeof query.saved === "string" ? query.saved : undefined;
  const latestWaiver = registrations.find((item) => item.waiver_safe_sport && item.waiver_hipaa && item.waiver_release);
  const history = registrations.map((item) => {
    let athlete = "";
    try {
      const payload = JSON.parse(item.payload) as Record<string, string>;
      athlete = [payload.athleteFirst, payload.athleteLast].filter(Boolean).join(" ");
    } catch {
      athlete = "";
    }
    return { ...item, athlete };
  });
  let waiverStatus = profile.waiver_status;
  if (latestWaiver && waiverStatus !== "complete") {
    await sql("update members set waiver_status = 'complete' where viewer_sub = $1 and waiver_status <> 'complete'", [viewer.sub]);
    waiverStatus = "complete";
  }
  return (
    <>
      <Banner title="Profile" crumbs={[{ href: "/", label: "Home" }, { href: "/member/documents", label: "Documents" }, { label: "Profile" }]} />
      <div className="site-wrap page-pad grid-2">
        <div>
          <Flash saved={saved} error={error} />
          {viewer.simulated ? <p className="note">This profile belongs to the simulated viewer {viewerLabel(viewer)}. It is not a real member account.</p> : null}
          <form action={updateProfile} className="card">
            <label className="field"><span>Name</span><input name="display_name" defaultValue={profile.display_name} required /></label>
            <p className="muted">Session email: {viewer.kind === "person" && viewer.email ? viewer.email : "Not provided by the session"}</p>
            <label className="field"><span>Contact email</span><input name="email" type="email" defaultValue={profile.email} /></label>
            <label className="field"><span>Time zone</span>
              <select name="timezone" defaultValue={profile.timezone}>
                {["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "UTC"].map((zone) => <option key={zone}>{zone}</option>)}
              </select>
            </label>
            <label className="field"><span>Language</span>
              <select name="language" defaultValue={profile.language}>
                <option value="en-US">English (US)</option>
                <option value="en-GB">English (UK)</option>
                <option value="es">Español</option>
              </select>
            </label>
            <p className="muted">The site stays in English. The language is saved on this profile for the club.</p>
            <label className="check"><input type="checkbox" name="dark_mode" defaultChecked={profile.dark_mode} /> Dark mode</label>
            <p className="muted">Registered {prettyStamp(profile.registered_at)}. Last visited {profile.last_visited ? prettyStamp(profile.last_visited) : "just now"}.</p>
            <p className="muted">Passkeys are not used. This portal follows your login session.</p>
            {access.board ? <p><a href="/board">Board portal</a></p> : null}
            <SubmitButton>Save profile</SubmitButton>
          </form>
        </div>
        <div>
          <h2>Registration history</h2>
          {history.length === 0 ? <p className="muted">No registrations from this session yet.</p> : (
            <ul>
              {history.map((item) => (
                <li key={item.id}>{item.athlete ? `${item.athlete} · ` : ""}{item.plan_name} · {item.status} · {prettyStamp(item.created_at)}</li>
              ))}
            </ul>
          )}
          <h2>Waiver status</h2>
          <p>{latestWaiver ? `SafeSport, HIPAA, and the release were acknowledged on ${prettyStamp(latestWaiver.created_at)}.` : "No complete waiver packet from this session yet."}</p>
          <p className="muted">Directory waiver label: {waiverStatus}.</p>
        </div>
      </div>
    </>
  );
}
