import type { Metadata } from "next";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "LimeClip — Twój najlepszy moment już się wydarzył",
  description:
    "LimeClip nagrywa rozgrywkę w tle i zapisuje ostatnie 30 sekund jednym klawiszem. Szybszy, lżejszy i bogatszy od medal.tv — napisany w Rust.",
  metadataBase: new URL("https://limeclip.vercel.app"),
  openGraph: {
    title: "LimeClip — Twój najlepszy moment już się wydarzył",
    description:
      "Zawsze włączony retro-bufor, zero wpływu na FPS, link do klipu w kilka sekund.",
    url: "https://limeclip.vercel.app",
    siteName: "LimeClip",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "LimeClip — Twój najlepszy moment już się wydarzył",
    description:
      "Zawsze włączony retro-bufor, zero wpływu na FPS, link do klipu w kilka sekund.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pl">
      <body>{children}</body>
    </html>
  );
}
