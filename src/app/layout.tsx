import type { Metadata } from "next";
import AppProviders from "@/components/providers/app-providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "AdUniver CRM",
  description: "Інформаційна управляюча система для рекламної агенції",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uk">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
