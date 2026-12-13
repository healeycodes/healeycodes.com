import fs from "fs";
import path from "path";
import imageSize from "image-size";
import mp4box from 'mp4box';

import React from "react";
import Link from "next/link";

import Markdown from "markdown-to-jsx";
import { getAllPostIds, getPostData, getNextAndPrevPosts } from "../lib/posts";

import Layout from "../components/layout";
import SpacedImage from "../components/image";
import Code from "../components/code";
import Date from "../components/date";
import Newsletter from "../components/newsletter";
import { AldousBroder, IntroMaze, RandomDFS, TreeDiameter, WilsonsAlgorithm } from "../components/visuals/mazes/components";
import { KnightAttack, WhitePawnAttacks } from "../components/visuals/bitboards/components";
import { Fibonacci, HelloWorld, Ladder } from "../components/visuals/icepath/components";
import { Compiler, Tokenizer, VM } from "../components/visuals/forth/components";
import { Easy16thOct25Solver, Medium14thOct25Solver, Hard16thOct25Solver } from "../components/visuals/pips/components";
import { SokobanVisual } from "../components/visuals/sokoban/components";
import { SurfVisual } from "../components/visuals/surf/components";
import { ChessVisual } from "../components/visuals/chess/components";
import { TspVisual } from "../components/visuals/tsp/components";
import { AstigmoVisual } from "../components/visuals/astigmo/components";

const isVideo = /\.mp4$/;

function requestedPixelWidth(width) {
  const pixelWidth = Number(width);
  return Number.isFinite(pixelWidth) && pixelWidth > 0
    ? Math.floor(pixelWidth)
    : undefined;
}

export async function getStaticPaths() {
  const paths = getAllPostIds();
  return {
    paths,
    fallback: false,
  };
}

export async function getStaticProps({ params }) {
  const postData = await getPostData(params.id);

  const postImages = path.join(process.cwd(), "public", "posts", params.id);
  const imageMetadata = {};
  const videoMetadata = {};

  const getVideoDimensions = async (filePath): Promise<{ width: number, height: number }> => {
    return new Promise((resolve, reject) => {
      const mp4boxFile = mp4box.createFile();
      fs.readFile(filePath, (err, data) => {
        if (err) { throw err };
        const buf = new Uint8Array(data).buffer
        // @ts-ignore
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
        imageMetadata[image] = { ...imageSize(path.join(postImages, image)) };
      });

    for (const fp of files.filter(fp => fp.match(isVideo))) {
      videoMetadata[fp] = { ...(await getVideoDimensions(path.join(postImages, fp))) }
    }
  }

  let prevPost = null;
  let nextPost = null;
  const nextAndPrevPosts = getNextAndPrevPosts(params.id);
  // @ts-ignore
  if (nextAndPrevPosts.previous !== null) {
    // @ts-ignore
    prevPost = {
      // @ts-ignore
      id: nextAndPrevPosts.previous,
      // @ts-ignore
      ...getPostData(nextAndPrevPosts.previous),
    };
  }
  // @ts-ignore
  if (nextAndPrevPosts.next !== null) {
    // @ts-ignore
    nextPost = {
      // @ts-ignore
      id: nextAndPrevPosts.next,
      // @ts-ignore
      ...getPostData(nextAndPrevPosts.next),
    };
  }

  return {
    props: {
      // @ts-ignore
      id: params.id,
      source: postData.content,
      imageMetadata,
      videoMetadata,
      ...postData,
      prevPost,
      nextPost,
    },
  };
}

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
}) {
  const seo = { title, description, image };

  return (
    <Layout {...seo}>
      <header>
        <h1 className="post-title">{title}</h1>
        <p className="post-date">
          <Date dateString={date} />
        </p>
      </header>
      <main className="post-text">
        {outdated === true ? <aside>
          <small><b>This is outdated!</b> I don't stand by this post anymore — my beliefs have changed, or I've stopped doing it this way, or I realized it's just flat out wrong. I like keeping old writing online to look back on so that's why it's still here, in its glorious wrongness.</small>
        </aside> : null}
        <Markdown
          options={{
            createElement(type, props, children) {
              if (type === "img") {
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
                return (
                  <SpacedImage
                    {...props} // @ts-ignore
                    src={`/posts/${id}/${props.src}`} // @ts-ignore
                    originalHeight={imageMetadata[props.src].height} // @ts-ignore
                    originalWidth={imageMetadata[props.src].width}
                    quality={100}
                    priority={true}
                  />
                ); // @ts-ignore
              } else if (type === "code" && props.className) { // @ts-ignore 
                const language = props.className.replace("lang-", "");
                return <Code children={children} language={language} />;
              } else if (type === "div" && props.className === "mazes") {
                if (props.id === 'randomDFS') {
                  return RandomDFS()
                } else if (props.id === 'introMaze') {
                  return IntroMaze()
                } else if (props.id === 'aldousBroder') {
                  return AldousBroder()
                } else if (props.id === 'wilsonsAlgorithm') {
                  return WilsonsAlgorithm()
                } else if (props.id === 'treeDiameter') {
                  return TreeDiameter()
                }
              } else if (type === "div" && props.className === "icepath") {
                if (props.id === 'fibonacci') {
                  return Fibonacci()
                } else if (props.id === 'helloWorld') {
                  return HelloWorld()
                } else if (props.id === 'ladder') {
                  return Ladder()
                }
              } else if (type === "div" && props.className === "bitboards") {
                if (props.id === 'whitePawnAttacks') {
                  return WhitePawnAttacks()
                } else if (props.id === 'knightAttack') {
                  return KnightAttack()
                }
              } else if (type === "div" && props.className === "forth") {
                if (props.id === 'tokenizer') {
                  return <Tokenizer />
                } else if (props.id === 'compiler') {
                  return <Compiler />
                } else if (props.id === 'vm') {
                  return <VM />
                }
              } else if (type === "div" && props.className === "pips") {
                const text = props.text ? <p>{props.text}</p> : null;
                if (props.id === 'easy') {
                  return <Easy16thOct25Solver showCanvas={props.canvas} withOptimizations={props.withOptimizations}>{text}</Easy16thOct25Solver>
                } else if (props.id === 'medium') {
                  return <Medium14thOct25Solver showCanvas={props.canvas} withOptimizations={props.withOptimizations}>{text}</Medium14thOct25Solver>
                } else if (props.id === 'hard') {
                  return <Hard16thOct25Solver showCanvas={props.canvas} withOptimizations={props.withOptimizations}>{text}</Hard16thOct25Solver>
                }
              } else if (type === "div" && props.className === "sokoban") {
                return <SokobanVisual key={props.id} id={props.id} />
              } else if (type === "div" && props.className === "surf") {
                return <SurfVisual key={props.id} id={props.id} caption={props.caption} />
              } else if (type === "div" && props.className === "chess") {
                return <ChessVisual key={props.id} id={props.id} caption={props.caption} />
              } else if (type === "div" && props.className === "tsp") {
                return <TspVisual key={props.id} id={props.id} caption={props.caption} />
              } else if (type === "div" && props.className === "astigmo") {
                return <AstigmoVisual key={props.id} id={props.id} caption={props.caption} />
              }
              return React.createElement(type, props, children);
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
            <Link href={`/${prevPost.id}`} legacyBehavior>{`← ${prevPost.title}`}</Link>
          </div>
        ) : null}
        {nextPost ? (
          <div className="other-posts-link next">
            <Link href={`/${nextPost.id}`} legacyBehavior>{`${nextPost.title} →`}</Link>
          </div>
        ) : null}
      </div>
      <style jsx>{`
        header {
          padding-top: 16px;
          padding-bottom: 16px;
        }
        .post-title {
          margin-bottom: 0px;
          padding-bottom: 0px;
        }
        .post-text {
          padding-top: 16px;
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
