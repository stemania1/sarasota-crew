import type { Metadata } from "next";
import { Lato, Poppins, Prompt } from "next/font/google";
import { getMemberBySub } from "@/lib/queries";
import { currentViewer } from "@/lib/viewer";
import "./globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-poppins" });
const lato = Lato({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-lato" });
const prompt = Prompt({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-prompt" });

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Sarasota Crew", template: "%s · Sarasota Crew" },
  description: "Empowering Lives. One Rower At A Time. Youth and masters rowing in Osprey and at Nathan Benderson Park.",
  icons: { icon: "/brand/logo.png" },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const viewer = await currentViewer();
  const profile = viewer.verified ? await getMemberBySub(viewer.sub) : null;
  const dark = profile?.dark_mode === true;
  return (
    <html lang="en" className={`${poppins.variable} ${lato.variable} ${prompt.variable}${dark ? " dark" : ""}`}>
      <body>{children}</body>
    </html>
  );
}
