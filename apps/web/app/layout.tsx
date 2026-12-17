import type { Metadata } from "next";
import "@fontsource-variable/cinzel";
import "@fontsource-variable/alegreya";
import "./globals.css";

export const metadata: Metadata = {
  title: "DNDScribe",
  description:
    "Turn your D&D sessions into a scrapbook your whole party can keep.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
