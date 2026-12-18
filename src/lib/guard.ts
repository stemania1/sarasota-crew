import { headers } from "next/headers";
import { currentViewer, type VerifiedViewer } from "@/lib/viewer";

export class GuardError extends Error {
  code: "origin" | "auth" | "role";

  constructor(code: "origin" | "auth" | "role") {
    super(code);
    this.code = code;
  }
}

export class FormError extends Error {}

export async function guardOrigin(): Promise<void> {
  const h = await headers();
  const site = h.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") throw new GuardError("origin");
  if (!site) {
    const origin = h.get("origin");
    if (!origin || origin === "null") throw new GuardError("origin");
  }
}

export async function guardWrite(): Promise<VerifiedViewer> {
  await guardOrigin();
  const viewer = await currentViewer();
  if (!viewer.verified || viewer.sub === "") throw new GuardError("auth");
  return viewer;
}

export function isNextRedirect(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("digest" in error)) return false;
  const digest = String((error as { digest?: unknown }).digest);
  return digest.includes("NEXT_REDIRECT") || digest.includes("NEXT_HTTP_ERROR_FALLBACK");
}
