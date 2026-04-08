import type { Metadata } from "next";
import { Anton_SC, Boldonse, DM_Sans, Google_Sans } from "next/font/google";

import "./globals.css";

const boldonse = Boldonse({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
  adjustFontFallback: false
});

const antonSc = Anton_SC({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-ui"
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body"
});

const googleSans = Google_Sans({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-google-sans"
});

export const metadata: Metadata = {
  title: "Range",
  description: "Real-time multiplayer higher/lower guessing game"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${boldonse.variable} ${antonSc.variable} ${dmSans.variable} ${googleSans.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
