import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "BriefReady — From Vague Requests to Evidence-Backed Project Briefs",
  description:
    "Turn vague client project descriptions into structured, evidence-backed requirements, deliverables checklists, and prioritized client questions.",
  openGraph: {
    title: "BriefReady — Evidence-First Project Brief Review",
    description:
      "Uncover missing requirements, catch contradictions, inspect verbatim source evidence, and export clear project briefs.",
    type: "website",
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
      className={`${fraunces.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#F8F7F4] text-[#14171A] font-sans antialiased selection:bg-[#CCFBF1] selection:text-[#115E59]">
        {children}
      </body>
    </html>
  );
}
