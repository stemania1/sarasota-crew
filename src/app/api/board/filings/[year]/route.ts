import { readFile } from "node:fs/promises";
import { lookupAccess } from "@/lib/access";
import { FILING_YEARS, filingXmlFilename, filingXmlPath, type FilingYear } from "@/lib/board-finance";
import { viewerFromRequest } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function asYear(value: string): FilingYear | null {
  const year = value.replace(/^FY/i, "");
  return (FILING_YEARS as readonly string[]).includes(year) ? (year as FilingYear) : null;
}

export async function GET(request: Request, context: { params: Promise<{ year: string }> }) {
  const year = asYear((await context.params).year);
  if (!year) return new Response("Not found", { status: 404 });
  const viewer = await viewerFromRequest(request);
  if (!viewer.verified) return new Response("Sign in required", { status: 401 });
  const access = await lookupAccess(viewer);
  if (!access.board) return new Response("Board access required", { status: 403 });
  const xml = await readFile(filingXmlPath(year));
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filingXmlFilename(year)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
