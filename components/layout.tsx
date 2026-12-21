import siteConfig from "../siteConfig.json";

import Head from "next/head";
import { useRouter } from "next/router";
import type { ReactNode } from "react";

import Nav from "./nav";
import codeTheme from "./codeTheme";

type LayoutProps = {
  children: ReactNode;
  title: string;
  // Title for social cards (og:title / twitter:title). Defaults to `title`.
  socialTitle?: string;
  description: string;
  image?: string | null;
  // Set for posts so they're shared as articles rather than as a website.
  publishedTime?: string;
  // Pages that shouldn't claim a canonical URL (e.g. the 404 page).
  noCanonical?: boolean;
};

export default function Layout({
  children,
  title,
  socialTitle = title,
  description,
  image = null,
  publishedTime,
  noCanonical = false,
}: LayoutProps) {
  const { asPath } = useRouter();
  const pathname = asPath.split(/[?#]/)[0];
  const canonicalUrl = `${siteConfig.SITE_URL}${pathname}`;

  return (
    <div className="container">
      <Head>
        <title>
          {`${title} — ${siteConfig.AUTHOR_NAME}`}
        </title>
        <meta name="description" content={description} />
        <link
          rel="alternate"
          type="application/rss+xml"
          title={`RSS Feed for ${siteConfig.SITE_URL}`}
          href="/feed.xml"
        />
        <link rel="shortcut icon" href="/favicon.ico" />

        <meta charSet="UTF-8" />

        <meta property="og:title" content={socialTitle} />
        <meta property="og:description" content={description} />
        {noCanonical ? null : <link rel="canonical" href={canonicalUrl} />}
        {noCanonical ? null : <meta property="og:url" content={canonicalUrl} />}
        <meta property="og:type" content={publishedTime ? "article" : "website"} />
        {publishedTime ? <meta property="article:published_time" content={publishedTime} /> : null}
        {image ? <meta property="og:image" content={`${siteConfig.SITE_URL}${image}`} /> : null}

        <meta name="twitter:card" content={image ? "summary_large_image" : "summary"} />
        {image ? <meta name="twitter:image" content={`${siteConfig.SITE_URL}${image}`} /> : null}
        <meta
          name="twitter:site"
          content={`@${siteConfig.AUTHOR_TWITTER}`}
        />
        <meta
          name="twitter:creator"
          content={`@${siteConfig.AUTHOR_TWITTER}`}
        />
        <meta name="twitter:title" content={socialTitle} />
        <meta name="twitter:description" content={description} />

        <meta name="viewport" content="initial-scale=1.0, width=device-width" />
      </Head>
      <Nav />
      {children}
      <style jsx global>{`
        :root {
          --text: #1d1d27;
          --input-background: #fff;
          --link: #1366d4;
          --link-hover: #496495;
          --light-text: #73738b;
          --border: #b6b6c2;
          --code-border: #b6b6c294;
          --button: #4a7ddd;
          --button-text: #fff;
          --aside: #d7d5ce;
        }

        html,
        body {
          padding: 0;
          margin: 0;
          font-family: var(--font-sans), sans-serif;
          font-size: 17px;
          line-height: 1.65;
          letter-spacing: -0.01em;
        }

        h1,
        h2,
        h3,
        h4,
        h5,
        h6 {
          letter-spacing: -0.24px;
          line-height: 1.25;
          font-weight: 400;
          padding-top: 16px;
          padding-bottom: 0px;
        }

        p {
          margin-top: 20px;
          margin-bottom: 20px;
          line-height: 1.65;
          color: var(--text);
        }

        summary {
          cursor: pointer;
        }

        details.inline-code {
          margin-top: 20px;
          margin-bottom: 20px;
        }

        details.inline-code > summary {
          list-style: none;
          line-height: 1.65;
          color: var(--text);
        }

        details.inline-code > summary::-webkit-details-marker {
          display: none;
        }

        .see-code {
          white-space: nowrap;
        }

        .see-code::after {
          content: " ▸";
        }

        details.inline-code[open] .see-code::after {
          content: " ▾";
        }

        pre,
        code {
          font-family: var(--font-mono), monospace;
          font-size: 14px;
          border-radius: 0.4em;
        }

        code {
          font-size: 0.88em;
          background-color: ${codeTheme.plain.backgroundColor};
          padding: 3px;
          border-radius: 0.4em;
        }

        .prism-code {
          border-radius: 0.4em;
          border: 1px solid var(--code-border);
        }

        hr {
          border-top: 1px solid var(--border);
          margin-top: 48px;
          margin-bottom: 48px;
        }

        div[class*="language-"],
        div[class*="language-"] {
          line-height: 1.5;
          padding-top: 12px;
          padding-left: 8px;
          padding-right: 8px;
          padding-bottom: 12px;
          overflow: overlay;
        }

        * {
          box-sizing: border-box;
        }

        a {
          color: var(--link);
          text-decoration: none;
          word-wrap: break-word;
        }

        a:hover {
          color: var(--link-hover);
          text-decoration: none;
        }

        ul {
          padding-bottom: 3px;
          padding-left: 24px;
        }

        li {
          padding-top: 3px;
          padding-bottom: 3px;
          line-height: 1.65;
        }

        blockquote {
          color: var(--light-text);
          margin-left: 14px;
          margin-right: 0px;
          border-left-color: var(--border);
          border-left-style: solid;
          border-left-width: 2px;
        }

        blockquote > p {
          color: var(--light-text);
          padding-left: 14px;
        }
      `}</style>
      <style jsx>{`
        .container {
          margin-left: auto;
          margin-right: auto;
          max-width: ${siteConfig.LAYOUT_WIDTH}px;
          padding-top: 32px;
          padding-left: 14px;
          padding-right: 14px;
          padding-bottom: 96px;
        }
      `}</style>
    </div>
  );
}
