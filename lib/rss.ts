import siteConfig from "../siteConfig.json";
import fs from "fs";
import { Feed } from "feed";
import { getSortedPostsData } from "./posts";

const RSS_FEED_FOLDER = "./public";
const RSS_FEED = "./public/feed.xml";

export async function generateRssFeed() {
  const timer = Date.now();
  const posts = getSortedPostsData();
  // Use the newest post's date so the feed only changes when there's a new post.
  const date = new Date(posts[0].date);
  const author = {
    name: siteConfig.AUTHOR_NAME,
    email: siteConfig.AUTHOR_EMAIL,
    link: siteConfig.SITE_URL,
  };

  const feed = new Feed({
    title: siteConfig.SITE_TITLE,
    description: siteConfig.SITE_DESC,
    id: siteConfig.SITE_URL,
    link: siteConfig.SITE_URL,
    updated: date,
    generator: "Feed for Node.js",
    feedLinks: {
      rss2: `${siteConfig.SITE_URL}/feed.xml`,
    },
    author,
    copyright: "Andrew Healey",
  });

  posts.forEach((post) => {
    const url = `${siteConfig.SITE_URL}/${post.id}`;

    feed.addItem({
      title: post.title,
      id: url,
      link: url,
      description: post.description,
      author: [author],
      contributor: [author],
      date: new Date(post.date),
    });
  });

  fs.mkdirSync(RSS_FEED_FOLDER, { recursive: true });
  fs.writeFileSync(RSS_FEED, feed.rss2());
  console.log(`RSS feed built in ${Date.now() - timer}ms`);
}
