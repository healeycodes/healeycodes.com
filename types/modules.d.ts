// Ambient types for untyped modules.

declare module "mp4box" {
  type MP4ArrayBuffer = ArrayBuffer & { fileStart: number };
  type MP4Info = {
    tracks: { name: string; video: { width: number; height: number } }[];
  };
  interface MP4File {
    onError: (error: unknown) => void;
    onReady: (info: MP4Info) => void;
    appendBuffer(buffer: MP4ArrayBuffer): number;
    flush(): void;
  }
  const mp4box: { createFile(): MP4File };
  export default mp4box;
}

declare module "prism-react-renderer/prism" {
  const Prism: typeof import("prism-react-renderer").Prism;
  export default Prism;
}

// markdown-to-jsx 7.1.8 ships types, but its package.json "exports" hides them
// from "bundler" module resolution. Newer 7.x releases fix that but render code
// blocks differently, so the version is pinned and the bits we use are typed here.
declare module "markdown-to-jsx" {
  import type { ComponentType, FC, ReactElement, ReactNode } from "react";
  type MarkdownOptions = {
    createElement?: (
      type: string | ComponentType,
      props: Record<string, unknown>,
      children: ReactNode,
    ) => ReactElement | null;
  };
  const Markdown: FC<{ children: string; options?: MarkdownOptions }>;
  export default Markdown;
}
