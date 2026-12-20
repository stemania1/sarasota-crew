import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { sql } from "@/lib/db";

export const SESSION_COOKIE = "sc_session";

export const DEMO_ACCOUNTS = {
  admin: {
    sub: "demo:admin",
    email: "admin.demo@sarasotacrew.example",
    name: "Demo Admin",
    role: "admin",
  },
  member: {
    sub: "demo:member",
    email: "member.demo@sarasotacrew.example",
    name: "Demo Member",
    role: "member",
  },
  board: {
    sub: "demo:board",
    email: "board.demo@sarasotacrew.example",
    name: "Demo Board Member",
    role: "board",
  },
} as const;

const DEMO_SUBS = new Set<string>(Object.values(DEMO_ACCOUNTS).map((account) => account.sub));

export type DemoKey = keyof typeof DEMO_ACCOUNTS;

type SessionPayload = {
  sub: string;
  email: string;
  name: string;
  exp: number;
};

const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

function sessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim() ?? "";
  if (configured !== "") return configured;
  return "sarasota-crew-demo-session-v1";
}

function sign(body: string): string {
  return createHmac("sha256", sessionSecret()).update(body).digest("base64url");
}

export function encodeSession(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function decodeSession(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0 || dot !== token.lastIndexOf(".")) return null;
  const body = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  const expected = sign(body);
  const actual = Buffer.from(mac);
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length || !timingSafeEqual(actual, wanted)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<SessionPayload>;
    if (typeof parsed.sub !== "string" || parsed.sub === "") return null;
    if (typeof parsed.email !== "string" || typeof parsed.name !== "string") return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now() / 1000) return null;
    if (!DEMO_SUBS.has(parsed.sub)) return null;
    return { sub: parsed.sub, email: parsed.email, name: parsed.name, exp: parsed.exp };
  } catch {
    return null;
  }
}

export function demoAccountFromSub(sub: string) {
  return Object.values(DEMO_ACCOUNTS).find((account) => account.sub === sub) ?? null;
}

export function demoKeyFromSub(sub: string): DemoKey | null {
  if (sub === DEMO_ACCOUNTS.admin.sub) return "admin";
  if (sub === DEMO_ACCOUNTS.member.sub) return "member";
  if (sub === DEMO_ACCOUNTS.board.sub) return "board";
  return null;
}

export function tokenFromCookieHeader(header: string | null): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) return rest.join("=");
  }
  return undefined;
}

export async function secureCookie(): Promise<boolean> {
  if (process.env.VERCEL === "1") return true;
  const forwarded = (await headers()).get("x-forwarded-proto");
  return forwarded === "https";
}

export async function clearDemoSession(): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: await secureCookie(),
    maxAge: 0,
  });
}

export async function setDemoSession(account: DemoKey): Promise<void> {
  const demo = DEMO_ACCOUNTS[account];
  const token = encodeSession({
    sub: demo.sub,
    email: demo.email,
    name: demo.name,
    exp: Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS,
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: await secureCookie(),
    maxAge: MAX_AGE_SECONDS,
  });
}

/** Keep the public demo directory rows available for Vercel logins. */
export async function ensureDemoRoster(): Promise<void> {
  for (const account of [DEMO_ACCOUNTS.admin, DEMO_ACCOUNTS.member, DEMO_ACCOUNTS.board]) {
    await sql(
      `insert into members (viewer_sub, display_name, email, role, status, waiver_status, sample, last_visited)
       values ($1, $2, $3, $4, 'active', 'pending', false, now())
       on conflict (viewer_sub) do update
         set role = excluded.role,
             status = 'active',
             sample = false,
             last_visited = now()`,
      [account.sub, account.name, account.email, account.role],
    );
  }
}
