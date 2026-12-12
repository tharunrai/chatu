import type { Metadata, Viewport } from "next";
import { Fredoka } from "next/font/google";
import "./globals.css";



const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#241e3d",
};

export const metadata: Metadata = {
  // title: "ChatU - Real-time Chat",
  title: "Claude Code ",
  description: "A fast, real-time chat application.",
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
  openGraph: {
    title: "ChatU - Real-time Chat",
    description: "Join a room and start chatting instantly.",
    siteName: "ChatU",
    type: "website",
    images: [
      {
        url: '/logo.png',
        width: 800,
        height: 600,
        alt: 'ChatU Logo',
      }
    ]
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${fredoka.variable} h-full antialiased overflow-x-hidden`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("chatu-theme");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col overflow-x-hidden w-full max-w-full">{children}</body>
    </html>
  );
}
