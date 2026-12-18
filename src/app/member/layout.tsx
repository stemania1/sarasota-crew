import { SiteFooter, SiteHeader } from "@/components/chrome";
import { currentViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const viewer = await currentViewer();
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <SiteHeader />
      <main id="content">{children}</main>
      <SiteFooter canWrite={viewer.verified} />
    </>
  );
}
