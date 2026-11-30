import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Basil & Brass RSVP",
  description: "Upload a guest list and get a reliable final headcount and dietary summary.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
