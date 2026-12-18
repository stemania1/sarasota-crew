import type { Metadata } from "next";
import { getPage, getProduct } from "@/lib/queries";
import { currentViewer, viewerLabel } from "@/lib/viewer";
import { SiteView } from "@/site/view";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function pathOf(slug?: string[]) {
  return (slug ?? []).join("/");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = pathOf((await params).slug);
  if (slug === "") return { title: { absolute: "Sarasota Crew — Empowering Lives. One Rower At A Time." } };
  if (slug.startsWith("store/item/")) {
    const product = await getProduct(slug.split("/")[2] ?? "");
    return { title: product?.name ?? "Crew Store" };
  }
  if (slug.includes("/sign-up")) return { title: "Registration" };
  const page = await getPage(slug);
  return { title: page?.title ?? "Sarasota Crew" };
}

export default async function Page({ params, searchParams }: Props) {
  const slug = pathOf((await params).slug);
  const viewer = await currentViewer();
  const demoLogin = !viewer.verified || (viewer.verified && viewer.sub.startsWith("demo:"));
  return (
    <SiteView
      slug={slug}
      query={await searchParams}
      canWrite={viewer.verified}
      viewerName={viewer.verified ? viewerLabel(viewer) : "Guest"}
      simulated={viewer.verified && viewer.simulated}
      demoLogin={demoLogin}
    />
  );
}
