import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@/styles/globals.css";
import { SiteFooter } from "@/features/site/SiteFooter";
import { newsreader, onest } from "./fonts";
import { SITE_URL } from "./site-url";

const title = "Entrelinhas: teste o contrato antes de assinar";
const description =
  "Veja quanto custa sair antes, atrasar ou ter um reajuste no seu contrato de aluguel, com as cláusulas que geram cada conta.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  openGraph: { type: "website", locale: "pt_BR", siteName: "Entrelinhas", title, description },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#2437c9" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${newsreader.variable} ${onest.variable}`}>
      <body>
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
