import { cookies } from "next/headers";
import { secureCookie } from "@/lib/session";

export async function portalMode(): Promise<"member" | "guest"> {
  const jar = await cookies();
  return jar.get("sc_portal")?.value === "member" ? "member" : "guest";
}

export async function setPortal(mode: "member" | "guest") {
  const jar = await cookies();
  jar.set("sc_portal", mode, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: await secureCookie(),
    maxAge: 60 * 60 * 24 * 30,
  });
}
