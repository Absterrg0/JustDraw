import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://justdraw.abstergo.dev"),
  title: { default: "JustDraw — A calm canvas for clear ideas", template: "%s · JustDraw" },
  description: "A calm, local-first canvas for mapping ideas, systems, and product flows.",
  applicationName: "JustDraw",
  keywords: ["drawing canvas", "diagramming", "sketchbook", "product thinking", "local-first"],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml", sizes: "any" }],
    shortcut: "/icon.svg",
    apple: [{ url: "/apple-icon", sizes: "180x180", type: "image/png" }],
  },
  openGraph: { type: "website", siteName: "JustDraw", title: "JustDraw — A calm canvas for clear ideas", description: "A calm, local-first canvas for mapping ideas, systems, and product flows.", images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "JustDraw — A calm canvas for clear ideas." }] },
  twitter: { card: "summary_large_image", title: "JustDraw — A calm canvas for clear ideas", description: "A calm, local-first canvas for mapping ideas, systems, and product flows.", images: ["/twitter-image"] },
};

export const viewport: Viewport = { themeColor: "#FAF9F6", colorScheme: "light" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
