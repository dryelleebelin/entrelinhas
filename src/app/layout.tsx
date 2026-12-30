import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@/styles/globals.css";
import { SiteFooter } from "@/features/site/SiteFooter";
import { newsreader, onest } from "./fonts";

export const metadata: Metadata = {
  title: "Entrelinhas: teste o contrato antes de assinar",
  description:
    "Veja quanto custa sair antes, atrasar ou sofrer um reajuste no seu contrato de aluguel, com as cláusulas que geram cada conta.",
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
