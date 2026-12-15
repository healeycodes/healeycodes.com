// Ambient types for globals used by the site.

declare global {
  // The custom Prism grammars in lib/prism-*.js register themselves on this global.
  var Prism: typeof import("prism-react-renderer").Prism;
  // Some visuals can be run directly with `bun` to self-test.
  var Bun: { main: string } | undefined;
}

export {};
