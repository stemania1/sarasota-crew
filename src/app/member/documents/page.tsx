import { redirect } from "next/navigation";
import { lookupAccess } from "@/lib/access";
import { Banner } from "@/components/chrome";
import { DocumentBrowser } from "@/components/interactive";
import { portalMode } from "@/lib/portal";
import { listCategories, listDocuments } from "@/lib/queries";
import { currentViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export const metadata = { title: "Documents" };

function kindOf(mime: string) {
  if (mime.startsWith("image/")) return "Image";
  return "PDF document";
}

export default async function DocumentsPage() {
  const viewer = await currentViewer();
  const mode = await portalMode();
  const access = viewer.verified ? await lookupAccess(viewer) : null;
  if (!viewer.verified || !access?.member || mode !== "member") redirect("/login?next=/member/documents");
  const docs = await listDocuments("member");
  const categories = (await listCategories("member")).map((category) => category.name);
  return (
    <>
      <Banner title="Documents" crumbs={[{ href: "/", label: "Home" }, { label: "Documents" }]} />
      <div className="site-wrap page-pad">
        <p><a href="/member/profile">Your profile</a>{access?.board ? <> · <a href="/board">Board portal</a></> : null}</p>
        <DocumentBrowser
          viewBase="/member/documents"
          categories={categories}
          docs={docs.map((doc) => ({
            id: doc.id,
            title: doc.title,
            category: doc.category,
            description: doc.description,
            createdAt: new Date(doc.created_at).toISOString(),
            sortOrder: doc.sort_order,
            kind: kindOf(doc.mime),
          }))}
        />
      </div>
    </>
  );
}
