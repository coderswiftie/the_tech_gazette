import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter, Italianno, Newsreader } from "next/font/google";
import "./globals.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
});

const italianno = Italianno({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-italianno",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  weight: ["400", "500"],
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const siteUrl = process.env.SITE_URL?.trim() || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "The Tech Gazette — Daily Edition by Tomorrow, Inc.",
    template: "%s | The Tech Gazette",
  },
  description:
    "An independent daily technology briefing, wire, research digest, opportunities, and community spotlight by Tomorrow, Inc.",
  alternates: {
    types: {
      "application/rss+xml": "/feed.xml",
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${italianno.variable} ${inter.variable} ${ibmPlexMono.variable}`}
    >
      <body>
        <a href="#content" className="skip-link">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
