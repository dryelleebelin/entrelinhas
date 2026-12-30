import { Newsreader, Onest } from "next/font/google";

export const newsreader = Newsreader({
  subsets: ["latin"],
  weight: "variable",
  axes: ["opsz"],
  variable: "--font-title",
  display: "swap",
});

export const onest = Onest({
  subsets: ["latin"],
  weight: "variable",
  variable: "--font-ui",
  display: "swap",
});
