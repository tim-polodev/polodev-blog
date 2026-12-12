import type {Metadata} from "next";
import {Suspense} from "react";
import {Geist, Geist_Mono} from "next/font/google";
import "./globals.css";
import "prismjs/themes/prism-tomorrow.css";
import {GoogleTagManager} from '@next/third-parties/google';
import {ThemeProvider} from "@/components/ThemeProvider";
import {BlogTracker} from "@/components/BlogTracker";

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

export const metadata: Metadata = {
    title: "Polodev Blog",
    description: "Polodev Blog - A place to share tech knowledge and insights",
};

export default function RootLayout({
                                       children,
                                   }: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" suppressHydrationWarning>
        <body
            className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        >
        <ThemeProvider>
            {children}
        </ThemeProvider>
        <Suspense fallback={null}>
            <BlogTracker/>
        </Suspense>
        {process.env.NEXT_PUBLIC_GTM_ID && (
            <GoogleTagManager gtmId={process.env.NEXT_PUBLIC_GTM_ID}/>
        )}
        </body>
        </html>
    );
}