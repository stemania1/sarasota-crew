import { lookupAccess } from "@/lib/access";
import { buildPdf, safeFilename } from "@/lib/pdf";
import { getDocument } from "@/lib/queries";
import { viewerFromRequest } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const id = Number((await context.params).id);
  if (!Number.isInteger(id)) return new Response("Not found", { status: 404 });
  const doc = await getDocument(id);
  if (!doc) return new Response("Not found", { status: 404 });
  if (doc.visibility !== "public") {
    const viewer = await viewerFromRequest(request);
    if (!viewer.verified) return new Response("Sign in required", { status: 401 });
    const access = await lookupAccess(viewer);
    if (doc.visibility === "board") {
      if (!access.board) return new Response("Board access required", { status: 403 });
    } else if (!access.member) {
      return new Response("The club directory does not include this account.", { status: 403 });
    }
  }

  const inline = new URL(request.url).searchParams.get("inline") === "1";
  const disposition = `${inline ? "inline" : "attachment"}; filename="${safeFilename(doc.title, doc.file_base64 ? extension(doc.mime) : "pdf")}"`;
  const headers = {
    "Content-Disposition": disposition,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  };

  if (doc.file_base64) {
    const bytes = Buffer.from(doc.file_base64, "base64");
    return new Response(new Uint8Array(bytes), { headers: { ...headers, "Content-Type": doc.mime || "application/octet-stream" } });
  }
  const pdf = buildPdf(doc.title, doc.content_text || doc.description);
  return new Response(new Uint8Array(pdf), { headers: { ...headers, "Content-Type": "application/pdf" } });
}

function extension(mime: string): string {
  if (mime === "application/pdf") return "pdf";
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/webp") return "webp";
  if (mime === "text/markdown") return "md";
  return "txt";
}
