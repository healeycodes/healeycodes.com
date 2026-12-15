import fs from "fs";
import path from "path";
import matter from "gray-matter";

const POSTS_DIRECTORY = path.join(process.cwd(), "posts");

export type PostMeta = {
  id: string;
  title: string;
  description: string;
  date: string;
};

export type Post = PostMeta & {
  content: string;
  outdated: boolean;
  image: string | null;
};

export type PostLink = Pick<PostMeta, "id" | "title">;

function getPostFileNames(): string[] {
  return fs.readdirSync(POSTS_DIRECTORY).filter((fileName) => fileName.endsWith(".md"));
}

function idFromFileName(fileName: string): string {
  return fileName.replace(/\.md$/, "");
}

export function getAllPostIds() {
  return getPostFileNames().map((fileName) => ({
    params: {
      id: idFromFileName(fileName),
    },
  }));
}

// Every post page calls this (for next/prev links), so cache it per build worker.
let sortedPostsCache: PostMeta[] | null = null;

export function getSortedPostsData(): PostMeta[] {
  if (sortedPostsCache && process.env.NODE_ENV === "production") {
    return sortedPostsCache;
  }

  const allPostsData = getPostFileNames().map((fileName) => {
    const fullPath = path.join(POSTS_DIRECTORY, fileName);
    const fileContents = fs.readFileSync(fullPath, "utf8");
    const matterResult = matter(fileContents);

    return {
      id: idFromFileName(fileName),
      title: matterResult.data.title,
      description: matterResult.data.description,
      date: matterResult.data.date,
    };
  });

  // Sort posts by date, newest first
  sortedPostsCache = allPostsData.sort(({ date: a }, { date: b }) => {
    if (a < b) {
      return 1;
    } else if (a > b) {
      return -1;
    } else {
      return 0;
    }
  });
  return sortedPostsCache;
}

export function getPostData(id: string): Post {
  const fullPath = path.join(POSTS_DIRECTORY, `${id}.md`);
  const fileContents = fs.readFileSync(fullPath, "utf8");
  const matterResult = matter(fileContents);

  return {
    id,
    content: matterResult.content,
    title: matterResult.data.title,
    description: matterResult.data.description,
    date: matterResult.data.date,
    outdated: matterResult.data.outdated || false,
    image: matterResult.data.image || null,
  };
}

export function getNextAndPrevPosts(id: string): {
  previous: PostLink | null;
  next: PostLink | null;
} {
  // Oldest first
  const allPosts = [...getSortedPostsData()].reverse();
  const i = allPosts.findIndex((post) => post.id === id);
  const toLink = (post: PostMeta | undefined): PostLink | null =>
    post ? { id: post.id, title: post.title } : null;

  if (i === -1) {
    return { previous: null, next: null };
  }
  return { previous: toLink(allPosts[i - 1]), next: toLink(allPosts[i + 1]) };
}
