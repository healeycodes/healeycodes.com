import siteConfig from "../siteConfig.json";
import mePresenting from "../public/assets/presenting-high-res.jpg";

import Image from "next/image";
import Link from "next/link";

import Layout from "../components/layout";
import Newsletter from "../components/newsletter";

import { getSortedPostsData, getPostData } from "../lib/posts";
import { generateRssFeed } from "../lib/rss";
import { getAllNotes } from "../lib/notes";

import { Fibonacci } from "../components/visuals/icepath/components";
import vercelChangelogs from "../data/vercel-changelogs.json";

export async function getStaticProps() {
  await generateRssFeed();

  const allPostsData = getSortedPostsData();
  // Count posts
  const words = allPostsData.reduce(
    (count, current) =>
      count + getPostData(current.id).content.split(" ").length,
    0
  ) +
    // Count notes
    getAllNotes().reduce((count, current) => count + current.content.split(" ").length, 0)
  return {
    props: {
      postCount: allPostsData.length,
      description: siteConfig.SITE_DESC,
      words,
    },
  };
}

export default function Home({ postCount, description, words }: { postCount: number, description: string, words: number }) {
  function numberWithCommas(x: number) {
    // https://stackoverflow.com/a/2901298
    return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  return (
    <Layout title="Blog" socialTitle={siteConfig.SITE_TITLE} description={description}>
      <main>
        <div className="intro">
          <h1>Intro</h1>
          <p>
            Welcome to my website. I've
            written {numberWithCommas(words)} words
            across <Link href="/articles">{postCount} articles</Link> on
            this <a href={siteConfig.REPO_URL}>open source</a> website. They've reached the front page of Hacker
            News <a href="https://hn.algolia.com/?dateRange=all&page=0&prefix=false&query=healeycodes.com%20-queuedle&sort=byPopularity&type=story">25 times</a>.
          </p>
          <p>
            I've worked as a Member of Technical Staff at Vercel since 2021, mostly on the distributed build pipeline that runs untrusted customer code, as well as the underlying compute platform, website, and CLI. I keep a list of the <Link href="/vercel-changelogs">{vercelChangelogs.entries.length} changelogs</Link> I've been an author on.
          </p>
          <p>
            I really enjoy researching and coming up with interesting questions and answers. I used to strongly identify as a "software engineer" but I'm trying to detach from that label so that I'm not limited by it.
          </p>
          <p>
            I trained <Link href="/running-an-llm-on-the-apollo-guidance-computer">an LLM that runs on the Apollo Guidance Computer</Link>. Apollo-81K-Instruct is a real GPT w/ 81,415 parameters, and I compared it against ELIZA (best chatbot of the 1960s).
          </p>
          <p>
            I have mild astigmatism and sometimes work without my glasses so I modeled the blur I see and <Link href="/evolving-a-coding-font-for-astigmatism">evolved a coding font</Link> against it. It's called <code className="astigmo">Astigmo</code>.
          </p>
          <p>My <Link href="/introducing-the-worlds-strongest-sokoban-solver">state-of-the-art Sokoban solver</Link> has been independently verified as the strongest Sokoban solver in the world, leading both the Open Test Suite and Large Test Suite.</p>
          <p>
            I contributed novel chess research by training a model to measure how much move timings can help de-anonymize players via their <Link href="/fingerprinting-chess-players-by-their-move-timings">chess fingerprint</Link>.
          </p>
          <p>
            My most popular article so far has been <Link href="/the-math-behind-counter-strike-surfing">The Math Behind Counter-Strike Surfing</Link>, which dives into Source engine physics and surf maps, as well as <Link href="/the-math-behind-counter-strike-surfing#my-surfing-bot">autonomous map exploration</Link>.
          </p>
          <p>
            I'm a big fan of optimization-shaped problems and speedrunning, and I combined these by creating a new World of Warcraft speedrun called <Link href="/the-travelling-salesman-of-azeroth">The Travelling Salesman of Azeroth</Link> and showed how to model a game world and plan/execute optimal routes with bots.
          </p>
          <h2>Before Agents</h2>
          <p>
            Before the AI/LLM/agent evolution, my ability (like everyone's) was far more constrained! So these projects are more zoomed into specific programming concepts so I could build a deep understanding of systems + algorithms.
          </p>
          <p>
            I wrote about how SIMD can make some programs <Link href="/counting-words-at-simd-speed">orders of magnitude quicker</Link>, and <Link href="/what-makes-llm-tokenization-slow">what makes LLM tokenization slow</Link>.
          </p>
          <p>
            I wrote <Link href="/maybe-the-fastest-disk-usage-program-on-macos">one of the fastest disk-usage programs on macOS</Link> by
            using macOS-specific system calls, and then
            made it faster by <Link href="/optimizing-my-disk-usage-program">reducing thread scheduling overhead and lock contention</Link>. I
            also showed how to beat the performance of <code>grep</code> by just <Link href="/beating-grep-with-go">using goroutines</Link>.
          </p>
          <p>
            I like learning by building things from scratch; like a <Link href="/building-a-runtime-with-quickjs">JavaScript runtime</Link> and a <Link href="/building-a-shell">tiny shell</Link>.
          </p>
          <p>
            My <Link href="/installing-npm-packages-very-quickly">experimental package manager</Link> uses simple concurrency patterns to be faster than every package manager aside from Bun (mine is 11% slower) when cold-installing from a lockfile.
          </p>
          <p>
            I've created a few small programming languages and related tools, including a <Link href="/compiling-a-forth"> Forth compiler</Link>, a <Link href="/lisp-to-javascript-compiler">Lisp-to-JavaScript compiler</Link>, which I turned into an <Link href="/lisp-compiler-optimizations">optimizing compiler</Link>, and for which I wrote a <Link href="/compiling-lisp-to-bytecode-and-running-it">bytecode VM</Link>.
            I also built an <Link href="/adding-for-loops-to-an-interpreter">interpreted language</Link> with a C-style syntax, which I <Link href="/profiling-and-optimizing-an-interpreter">profiled and made faster</Link>; I later added a <Link href="/a-custom-webassembly-compiler">WebAssembly compiler</Link>. I also wrote a tiny compiler that <Link href="/a-tiny-compiler-for-data-parallel-kernels">rewrites plain loops into data-parallel kernels</Link>.
          </p>
          <p>
            One of my favorite compiler hacks is <Link href="/adding-defer-to-the-typescript-compiler">adding Go's defer to the TypeScript compiler</Link>.
          </p>
          <p>
            Below, you can see my <Link href="/icepath-a-2d-programming-language">2D programming language</Link> calculating the first ten numbers in the Fibonacci sequence.
          </p>
          <Fibonacci />
          <p>
            I really enjoy games (chess, scrabble, sudoku), puzzles, and solvers. I built my <Link href="/building-my-own-chess-engine">own chess engine</Link>, and created visualizations for understanding <Link href="/visualizing-chess-bitboards">how bitboards can be used to store chess game state</Link>. I wrote about how to <Link href="/2d-multiplayer-from-scratch">build 2D multiplayer from scratch</Link>, a daily puzzle game I designed called <Link href="/how-i-made-queuedle">Queuedle</Link>, and some <Link href="/generating-mazes">maze generation algorithms</Link>.
          </p>
          <p>
            My favorite solver I've worked on is <Link href="/solving-nyt-pips-puzzle">for The New York Times' Pips puzzle</Link>.
          </p>
          <p>
            I'm a big fan of classic FPS games like Quake and Counter-Strike. I worked on a tool to <Link href="/rendering-counter-strike-demos-in-the-browser">analyze Counter-Strike demos in the browser</Link>, and a program that <Link href="/compressing-cs2-demos">compresses Counter-Strike demos by 13×</Link>.
          </p>
          <p>
            I did a <Link href="/my-time-at-the-recurse-center">six-week batch at the Recurse Center</Link> where I worked on many projects and paired with many excellent programmers. One of the projects I worked on was a text editor that I <Link href="/making-a-text-editor-with-a-game-engine">built using a game engine</Link>.
          </p>
          <p>
            I've written about <Link href="/sandboxing-javascript-code">how to sandbox JavaScript</Link> using Deno, how to <Link href="/running-untrusted-python-code">sandbox Python using seccomp</Link>, and how to take over the <code>getrandom</code> system call <Link href="/making-python-less-random">using ptrace</Link>.
          </p>
          <h2>The Author</h2>
          <Image
            src={mePresenting}
            placeholder="blur"
            alt="Presenting: When Does Development Spark Joy? Sentimental analysis of commit messages."
            quality={100}
            priority={true}
            style={{ borderRadius: '0.4em', width: '100%', height: 'auto' }}
          />
          <p>
            I live in the UK with my wife, our three young children, and a cat called Moose.
          </p>
          <p>
            Technical books I recommend include <i>Crafting Interpreters</i> and <i>The Computational Beauty of Nature</i>. For general fiction, I recommend the authors Patricia Lockwood and Ben Lerner. For sci-fi, I recommend the <i>Dune</i> series (1-6 are amazing, 7-9 are odd) and the <i>Remembrance of Earth's Past</i> trilogy. For non-fiction, I recommend <i>The Orchid Thief</i> and <i>Nothing to Envy</i>.
          </p>
          <p>
            I love getting email and you can reach me by running the following code in your browser's developer console: <code>atob('aGVhbGV5Y29kZXNAZ21haWwuY29t')</code>.
          </p>
        </div>
      </main>
      <footer>
        <Newsletter />
      </footer>
      <style jsx global>{`
        @font-face {
          font-family: Astigmo;
          src: url(/astigmo-figs/fonts/astigmo-regular.woff2) format("woff2");
          font-weight: 400;
          font-style: normal;
          font-display: swap;
        }
      `}</style>
      <style jsx>{`
        .astigmo {
          font-family: Astigmo, monospace;
        }
        .intro {
          padding-bottom: 20px;
        }
        .posts {
          display: flex;
        }
        .posts-section {
          flex: 1;
          padding-right: 20px;
        }

        @media only screen and (max-width: ${siteConfig.LAYOUT_WIDTH}px) {
          .posts {
            display: block;
          }
          .posts-section {
            padding-right: 0px;
          }
        }
      `}</style>
    </Layout>
  );
}
