import type { Metadata, Viewport } from "next";
import { Fira_Sans_Extra_Condensed, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import "./globals.css";

import Providers from "@/components/Providers";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

// The design's three families. next/font serves them from this site, so the
// browser sends nothing to Google. Each needs the Cyrillic subset: without it
// Ukrainian text falls back to another font. The variables are read by the
// --font-* tokens in globals.css.
const displayFont = Fira_Sans_Extra_Condensed({
  subsets: ["cyrillic", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-fira",
  display: "swap",
});

const bodyFont = IBM_Plex_Sans({
  subsets: ["cyrillic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-sans",
  display: "swap",
});

const monoFont = IBM_Plex_Mono({
  subsets: ["cyrillic", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "STO UA",
    template: "%s | STO UA",
  },
  description: "STO UA — пошук СТО та автосервісів поруч із вами.",
  manifest: "/manifest.json",
  icons: { apple: "/logo192.png" },
};

export const viewport: Viewport = {
  themeColor: "#f7f5f0",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="uk"
      className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable}`}
    >
      <body>
        <Providers>
          <Header />
          {/* Each page sets its own width: some run edge to edge. */}
          <main>{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
