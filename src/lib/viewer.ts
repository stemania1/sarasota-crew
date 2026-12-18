import { cookies, headers } from "next/headers";
import { getIdentity } from "../../cursor/identity.js";
import { decodeSession, DEMO_ACCOUNTS, ensureDemoRoster, SESSION_COOKIE, tokenFromCookieHeader } from "@/lib/session";

export type VerifiedViewer = {
  verified: true;
  simulated: boolean;
  sub: string;
  kind: string;
  email: string;
  name: string;
  stage: string;
  appVisibility?: string;
  teamRole?: string;
};

export type Viewer = VerifiedViewer | { verified: false; reason: string };

function asViewer(value: unknown): Viewer {
  if (typeof value !== "object" || value === null || !("verified" in value)) {
    return { verified: false, reason: "invalid_claims" };
  }
  if (value.verified !== true) {
    const reason = "reason" in value && typeof value.reason === "string" ? value.reason : "missing_header";
    return { verified: false, reason };
  }
  const record = value as Record<string, unknown>;
  return {
    verified: true,
    simulated: record.simulated === true,
    sub: typeof record.sub === "string" ? record.sub : "",
    kind: typeof record.kind === "string" ? record.kind : "person",
    email: typeof record.email === "string" ? record.email : "",
    name: typeof record.name === "string" ? record.name : "",
    stage: record.stage === "preview" ? "preview" : "production",
    appVisibility: typeof record.appVisibility === "string" ? record.appVisibility : undefined,
    teamRole: typeof record.teamRole === "string" ? record.teamRole : undefined,
  };
}

function viewerFromDemoToken(token: string | undefined): Viewer | null {
  const session = decodeSession(token);
  if (!session) return null;
  const account = session.sub === DEMO_ACCOUNTS.admin.sub ? DEMO_ACCOUNTS.admin : DEMO_ACCOUNTS.member;
  return {
    verified: true,
    simulated: true,
    sub: account.sub,
    kind: "person",
    email: account.email,
    name: account.name,
    stage: "production",
  };
}

/**
 * Cursor identity wins when the host sends it. On Vercel that header is absent
 * and `VERCEL` disables the local simulated viewer, so a demo session cookie
 * is the signed-in member or admin.
 */
export async function currentViewer(): Promise<Viewer> {
  const identity = asViewer(await getIdentity(await headers()));
  if (identity.verified) return identity;
  const session = viewerFromDemoToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session || !session.verified) return identity;
  await ensureDemoRoster();
  return session;
}

export async function viewerFromRequest(request: Request): Promise<Viewer> {
  const identity = asViewer(await getIdentity(request));
  if (identity.verified) return identity;
  const session = viewerFromDemoToken(tokenFromCookieHeader(request.headers.get("cookie")));
  if (!session || !session.verified) return identity;
  await ensureDemoRoster();
  return session;
}

export function viewerLabel(viewer: VerifiedViewer): string {
  if (viewer.name.trim() !== "") return viewer.name.trim();
  if (viewer.kind === "key") return "API key";
  return "Signed-in viewer";
}
