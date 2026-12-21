import fs from "fs";
import path from "path";
import imageSize from "image-size";
import mp4box from 'mp4box';

import React from "react";
import type { GetStaticPaths, GetStaticProps } from "next";
import Link from "next/link";

import Markdown from "markdown-to-jsx";
import { getAllPostIds, getPostData, getNextAndPrevPosts, PostLink } from "../lib/posts";

import Layout from "../components/layout";
import SpacedImage from "../components/image";
import Code from "../components/code";
import type { Language } from "prism-react-renderer";
import Date from "../components/date";
import Newsletter from "../components/newsletter";
import { renderVisual } from "../components/visuals/registry";

const isVideo = /\.mp4$/;

function requestedPixelWidth(width: unknown) {
  const pixelWidth = Number(width);
  return Number.isFinite(pixelWidth) && pixelWidth > 0
    ? Math.floor(pixelWidth)
    : undefined;
}

type Dimensions = { width: number; height: number };

// Attributes markdown-to-jsx passes for an element (HTML attributes become strings).
type MarkdownAttributes = { [attribute: string]: string | undefined };

type PostProps = {
  id: string;
  title: string;
  description: string;
  date: string;
  outdated: boolean;
  image: string | null;
  source: string;
  imageMetadata: Record<string, Dimensions>;
  videoMetadata: Record<string, Dimensions>;
  prevPost: PostLink | null;
  nextPost: PostLink | null;
};

export const getStaticPaths: GetStaticPaths = async () => {
  const paths = getAllPostIds();
  return {
    paths,
    fallback: false,
  };
};

export const getStaticProps: GetStaticProps<PostProps, { id: string }> = async ({ params }) => {
  const id = params!.id;
  const { content, ...postData } = getPostData(id);

  const postImages = path.join(process.cwd(), "public", "posts", id);
  const imageMetadata: Record<string, Dimensions> = {};
  const videoMetadata: Record<string, Dimensions> = {};

  const getVideoDimensions = async (filePath: string): Promise<Dimensions> => {
    return new Promise((resolve, reject) => {
      const mp4boxFile = mp4box.createFile();
      fs.readFile(filePath, (err, data) => {
        if (err) { throw err };
        const buf = new Uint8Array(data).buffer as ArrayBuffer & { fileStart: number }
        buf.fileStart = 0

        mp4boxFile.onError = reject;
        mp4boxFile.onReady = (info) => {
          const videoTracks = info.tracks.filter(track => track.name === 'VideoHandler');
          resolve({ width: Math.max(...videoTracks.map(t => t.video.width)), height: Math.max(...videoTracks.map(t => t.video.height)) });
        };
        mp4boxFile.appendBuffer(buf);
        mp4boxFile.flush();
      });
    });
  };

  if (fs.existsSync(postImages)) {
    const files = fs.readdirSync(postImages);
    files
      .filter(fp => !fp.match(isVideo))
      .forEach((image) => {
        const { width, height } = imageSize(path.join(postImages, image));
        imageMetadata[image] = { width: width!, height: height! };
      });

    for (const fp of files.filter(fp => fp.match(isVideo))) {
      videoMetadata[fp] = await getVideoDimensions(path.join(postImages, fp));
    }
  }

  // Only the id and title are needed for the prev/next links.
  const { previous: prevPost, next: nextPost } = getNextAndPrevPosts(id);

  return {
    props: {
      ...postData,
      id,
      source: content,
      imageMetadata,
      videoMetadata,
      prevPost,
      nextPost,
    },
  };
};

export default function Post({
  id,
  title,
  description,
  date,
  outdated,
  image,
  imageMetadata,
  videoMetadata,
  source,
  prevPost,
  nextPost,
}: PostProps) {
  const seo = { title, description, image, publishedTime: date };

  return (
    <Layout {...seo}>
      <header>
        <h1 className="post-title">{title}</h1>
        <p className="post-date">
          <Date dateString={date} formatString="do MMM yyyy" />
        </p>
      </header>
      <main className="post-text">
        {outdated === true ? <aside>
          <small><b>This is outdated!</b> I don't stand by this post anymore — my beliefs have changed, or I've stopped doing it this way, or I realized it's just flat out wrong. I like keeping old writing online to look back on so that's why it's still here, in its glorious wrongness.</small>
        </aside> : null}
        <Markdown
          options={{
            createElement(type, rawProps, children) {
              const props = rawProps as MarkdownAttributes;
              if (type === "img" && props.src) {
                if (props.src.match(isVideo)) {
                  const naturalWidth = videoMetadata[props.src].width;
                  const requestedWidth = requestedPixelWidth(props.width);
                  return <video style={{ display: 'block', margin: '0 auto', maxWidth: '100%' }}
                    key={props.src}
                    controls={false}
                    autoPlay
                    playsInline
                    loop
                    muted
                    width={requestedWidth ? Math.min(requestedWidth, naturalWidth) : naturalWidth}
                    height="auto">
                    <source src={`/posts/${id}/${props.src}`} type="video/mp4"></source>
                  </video>
                }
                const { key, ...imageProps } = props;
                return (
                  <SpacedImage
                    key={key}
                    {...imageProps}
                    alt={props.alt as string}
                    src={`/posts/${id}/${props.src}`}
                    originalHeight={imageMetadata[props.src].height}
                    originalWidth={imageMetadata[props.src].width}
                    quality={100}
                    priority={true}
                  />
                );
              } else if (type === "code" && props.className) {
                const language = props.className.replace("lang-", "");
                return <Code language={language as Language}>{children as unknown as string}</Code>;
              } else if (type === "div") {
                const visual = renderVisual(props);
                if (visual) {
                  return visual;
                }
              }
              return React.createElement(type, rawProps, children);
            },
          }}
        >
          {source}
        </Markdown>
      </main>
      <hr />
      <Newsletter />
      <div className="other-posts">
        {prevPost ? (
          <div className="other-posts-link prev">
            <Link href={`/${prevPost.id}`}>{`← ${prevPost.title}`}</Link>
          </div>
        ) : null}
        {nextPost ? (
          <div className="other-posts-link next">
            <Link href={`/${nextPost.id}`}>{`${nextPost.title} →`}</Link>
          </div>
        ) : null}
      </div>
      <style jsx>{`
        header {
          padding-top: 16px;
          padding-bottom: 0px;
        }
        .post-title {
          margin-bottom: 0px;
          padding-bottom: 0px;
        }
        .post-text {
          padding-top: 0px;
        }
        .post-date {
          margin-top: 0px;
          padding-top: 8px;
          color: var(--light-text);
        }
        .other-posts {
          padding-top: 48px;
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          gap: 16px;
        }
        .other-posts-link {
          padding-bottom: 32px;
        }
        .other-posts-link.prev {
          text-align: left;
        }
        .other-posts-link.next {
          text-align: right;
        }
        aside {
          background-color: var(--aside);
          padding: 1.5em 1.5em;
          margin-bottom: 2.5em;
        }
      `}</style>
    </Layout>
  );
}
