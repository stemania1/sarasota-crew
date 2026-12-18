import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { lookupAccess } from "@/lib/access";
import { Banner } from "@/components/chrome";
import { portalMode } from "@/lib/portal";
import { getDocument } from "@/lib/queries";
import { currentViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export default async function MemberDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await currentViewer();
  const mode = await portalMode();
  const id = Number((await params).id);
  const access = viewer.verified ? await lookupAccess(viewer) : null;
  if (!viewer.verified || !access?.member || mode !== "member") redirect(`/login?next=/member/documents/${id}`);
  if (!Number.isInteger(id)) notFound();
  const doc = await getDocument(id);
  if (!doc || doc.visibility !== "member") notFound();
  return (
    <>
      <Banner title={doc.title} crumbs={[{ href: "/", label: "Home" }, { href: "/member/documents", label: "Documents" }, { label: doc.title }]} />
      <div className="site-wrap page-pad">
        <p>{doc.description}</p>
        <p><a className="btn-navy" href={`/api/documents/${doc.id}`}>Download</a> <Link href="/member/documents">Back to the library</Link></p>
        {doc.mime.startsWith("image/") && doc.file_base64 ? <img src={`/api/documents/${doc.id}?inline=1`} alt="" /> : null}
        {doc.mime === "application/pdf" && doc.file_base64 ? <iframe title={doc.title} src={`/api/documents/${doc.id}?inline=1`} style={{ width: "100%", height: 720, border: "1px solid #e3e8ef" }} /> : null}
        {doc.content_text ? <article className="card"><pre style={{ whiteSpace: "pre-wrap", margin: 0 }}>{doc.content_text}</pre></article> : null}
      </div>
    </>
  );
}
