import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PaperCanvas Studio — PDF & Image Page Layout Editor",
  description: "Drag, drop, crop, sign, arrange multiple PDFs and images on A4, Legal, Letter, A3, A5 paper and print directly.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased select-none overflow-hidden h-screen flex flex-col">
        {children}
      </body>
    </html>
  );
}
