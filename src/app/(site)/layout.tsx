import { SiteFooter, SiteHeader } from "@/components/chrome";
import { currentViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const viewer = await currentViewer();
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <SiteHeader />
      <main id="content">{children}</main>
      <SiteFooter canWrite={viewer.verified} />
      <a className="chat-launch" href="/#contact" aria-label="Contact Sarasota Crew">✉</a>
    </>
  );
}
