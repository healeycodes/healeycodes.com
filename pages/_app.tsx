import type { AppProps } from "next/app";
import { Inter, IBM_Plex_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";

// Self-hosted at build time. Inter is the variable font, so real bold/medium
// weights are available instead of browser-synthesized ones.
const inter = Inter({ subsets: ["latin"], display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: "400", display: "swap" });

function MyApp({ Component, pageProps }: AppProps) {
  return (
    <>
      <style jsx global>{`
        :root {
          --font-sans: ${inter.style.fontFamily};
          --font-mono: ${plexMono.style.fontFamily};
        }
      `}</style>
      <Component {...pageProps} />
      <Analytics />
    </>
  );
}

export default MyApp;
