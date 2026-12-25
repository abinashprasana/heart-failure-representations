import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Atmosphere from "./components/glass/Atmosphere";
import Navigation from "./components/Navigation";

const bodoni = Bodoni_Moda({ variable: "--font-display", subsets: ["latin"] });
const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://heart-failure-representations.vercel.app"),
  title: "Predicting heart failure from hospital histories | The Glass Heart",
  description:
    "MSc research by Abinash Prasana Selvanathan. One hospital history, kept in three different shapes and read by eight models on MIMIC-IV.",
  openGraph: { type: "website", siteName: "The Glass Heart" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#140a0d" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bodoni.variable} ${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Atmosphere />
        <Navigation />
        <i className="thread" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
