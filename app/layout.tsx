import type { Metadata } from "next";
import "./globals.css";
import MetaPixel from "./_components/MetaPixel";

export const metadata: Metadata = {
  title: "Après-midi — Digital Invitations",
  description: "Beautiful digital invitation websites for weddings, birthdays, and bachelorette parties.",
  // Meta Business Manager domain verification (Brand safety > Domains).
  ...(process.env.NEXT_PUBLIC_FB_DOMAIN_VERIFICATION
    ? { other: { "facebook-domain-verification": process.env.NEXT_PUBLIC_FB_DOMAIN_VERIFICATION } }
    : {}),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:ital,wght@0,400;0,500;0,700;0,800;1,400&family=Caveat:wght@600;700&family=Ms+Madi&family=Cinzel:wght@400;600&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500;1,600&family=Dancing+Script:wght@400;500;600;700&family=Fraunces:ital,wght@0,600;0,700;1,500&family=Permanent+Marker&family=Playfair+Display:wght@700;800&family=Poppins:wght@400;500;600;700&family=Quicksand:wght@500;600;700&family=Space+Grotesk:wght@500;700&family=Yellowtail&family=Inter:wght@400;500;600;700&family=Noto+Serif+Display:ital,wdth,wght@0,62.5,400;1,62.5,400&family=Pinyon+Script&family=Beth+Ellen&family=Walter+Turncoat&family=Hanken+Grotesk:wght@400;700&family=Sacramento&family=Gilda+Display&family=Jost:wght@300;400;500&family=Hurricane&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col">
        <MetaPixel />
        {children}
      </body>
    </html>
  );
}
