import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree, Mukta } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";
import { OrganizationSchema, WebsiteSchema } from "@/components/structured-data";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Spark - Ignite Learning for Indian Students",
    template: "%s | Spark"
  },
  description: "AI-powered educational platform designed for Indian students and teachers. Create engaging, interactive lessons with games, quizzes, and rewards. Learn faster with Spark!",
  keywords: [
    "online learning India",
    "AI education platform",
    "interactive lessons",
    "Indian students",
    "CBSE learning",
    "ICSE education",
    "educational technology",
    "e-learning India",
    "digital classroom",
    "personalized learning",
    "student engagement",
    "teacher resources",
    "gamified learning",
    "quiz platform",
    "homework help India"
  ],
  authors: [{ name: "Spark Education" }],
  creator: "Spark Education",
  publisher: "Spark Education",
  applicationName: "Spark",
  category: "Education",
  classification: "Education Technology",

  // Open Graph metadata
  openGraph: {
    type: "website",
    locale: "en_IN",
    alternateLocale: ["hi_IN", "en_US"],
    url: siteUrl,
    siteName: "Spark",
    title: "Spark - Ignite Learning for Indian Students",
    description: "AI-powered educational platform designed for Indian students and teachers. Create engaging, interactive lessons with games, quizzes, and rewards.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Spark - Ignite Learning",
        type: "image/png",
      }
    ],
  },

  // Twitter Card metadata
  twitter: {
    card: "summary_large_image",
    title: "Spark - Ignite Learning for Indian Students",
    description: "AI-powered educational platform designed for Indian students and teachers. Create engaging, interactive lessons.",
    images: ["/og-image.png"],
    creator: "@sparkedu",
    site: "@sparkedu",
  },

  // App links for mobile
  appleWebApp: {
    capable: true,
    title: "Spark",
    statusBarStyle: "black-translucent",
  },

  // Robots
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  // Icons
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },

  // Manifest
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  viewportFit: "cover",
  // The header is navy in both themes.
  themeColor: "#1f2b4d",
};

const fontDisplay = Bricolage_Grotesque({ variable: "--font-display", display: "swap", subsets: ["latin"] });
const fontBody = Figtree({ variable: "--font-body", display: "swap", subsets: ["latin"] });
// Lesson text is often Hindi; neither Latin face covers Devanagari.
const fontHindi = Mukta({ variable: "--font-hindi", weight: ["400", "600"], display: "swap", subsets: ["devanagari"], preload: false });

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${fontDisplay.variable} ${fontBody.variable} ${fontHindi.variable}`}>
      <head>
        {/* Structured Data for SEO */}
        <OrganizationSchema url={siteUrl} />
        <WebsiteSchema url={siteUrl} />
      </head>
      <body
        suppressHydrationWarning
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          storageKey="spark-theme"
        >
          {/* Skip to main content for accessibility */}
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:font-semibold focus:text-[#1f2b4d]"
          >
            Skip to main content
          </a>

          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
