import siteConfig from "../siteConfig.json";

import { Html, Head, Main, NextScript } from "next/document";

export default function Document() {
  return (
    <Html lang={siteConfig.SITE_LANG}>
      <Head />
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
