import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VerseNova — Une nouvelle façon de découvrir la Bible",
  description:
    "VerseNova imagine une expérience simple et apaisée pour découvrir des passages bibliques, les lire dans leur contexte et garder ceux qui vous parlent.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Roboto+Flex:opsz,wght@8..144,400;8..144,500;8..144,600;8..144,700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
