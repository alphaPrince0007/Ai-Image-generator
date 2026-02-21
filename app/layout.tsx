import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Product AI Generator | SEO & Catalog Images",
  description: "Upload a product image to get SEO-optimized copy and AI-generated catalog-style image variations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
