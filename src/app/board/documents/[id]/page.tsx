import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { lookupAccess } from "@/lib/access";
import { Banner } from "@/components/chrome";
import { getDocument } from "@/lib/queries";
import { currentViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export default async function BoardDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const rawId = (await params).id;
  const viewer = await currentViewer();
  if (!viewer.verified) redirect(`/login?next=/board/documents/${rawId}`);
  const access = await lookupAccess(viewer);
  if (!access.board) {
    return (
      <>
        <Banner title="Board portal" crumbs={[{ href: "/", label: "Home" }, { href: "/board", label: "Board" }, { label: "Document" }]} />
        <div className="site-wrap page-pad">
          <div className="card">
            <h2>Board access required</h2>
            <p>Board documents stay closed unless the directory role is board, staff, or admin.</p>
          </div>
        </div>
      </>
    );
  }
  const id = Number(rawId);
  if (!Number.isInteger(id)) notFound();
  const doc = await getDocument(id);
  if (!doc || doc.visibility !== "board") notFound();
  return (
    <>
      <Banner title={doc.title} crumbs={[{ href: "/", label: "Home" }, { href: "/board", label: "Board" }, { label: doc.title }]} />
      <div className="site-wrap page-pad">
        <p>{doc.description}</p>
        <p><a className="btn-navy" href={`/api/documents/${doc.id}`}>Download</a> <Link href="/board">Back to the board portal</Link></p>
        {doc.mime.startsWith("image/") && doc.file_base64 ? <img src={`/api/documents/${doc.id}?inline=1`} alt="" /> : null}
        {doc.mime === "application/pdf" && doc.file_base64 ? <iframe title={doc.title} src={`/api/documents/${doc.id}?inline=1`} style={{ width: "100%", height: 720, border: "1px solid #e3e8ef" }} /> : null}
        {doc.content_text ? <article className="card"><pre style={{ whiteSpace: "pre-wrap", margin: 0 }}>{doc.content_text}</pre></article> : null}
      </div>
    </>
  );
}
