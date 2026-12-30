import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LimeClip — clip your best plays with a single key",
  description:
    "LimeClip nagrywa w tle Twoje najlepsze momenty z gier i zapisuje je jednym klawiszem. Szybszy, lżejszy i bogatszy od medal.tv — napisany w Rust.",
  metadataBase: new URL("https://limeclip.vercel.app"),
  openGraph: {
    title: "LimeClip — clip your best plays with a single key",
    description:
      "Zawsze włączony retro-bufor, zero wpływu na FPS, natychmiastowe linki do klipów. Szybszy i lżejszy od medal.tv.",
    url: "https://limeclip.vercel.app",
    siteName: "LimeClip",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "LimeClip — clip your best plays with a single key",
    description:
      "Zawsze włączony retro-bufor, zero wpływu na FPS, natychmiastowe linki do klipów.",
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
