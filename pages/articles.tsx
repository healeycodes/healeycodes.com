import { getSortedPostsData, PostMeta } from "../lib/posts";
import Layout from "../components/layout";
import PostList from "../components/postList";
import { postStars } from "../data/posts";

export function getStaticProps() {
  return {
    props: { posts: getSortedPostsData() },
  };
}

export default function Articles({ posts }: { posts: PostMeta[] }) {
  const title = `Articles`;
  return (
    <Layout title={title} description="A list of every article I've written.">
      <h1>{title}</h1>
      <main>
        <p className="articles-intro">Here's a chronological list of all the posts on this website.
          A star (<span className="star">*</span>) means that I thought the post was pretty neat (or, that a lot of other people thought it was pretty neat).
        </p>
        <PostList
          entries={posts.map((post) => ({
            href: `/${post.id}`,
            title: post.title,
            description: post.description,
            date: post.date,
            starred: postStars.includes(post.id),
          }))}
          showYears={true}
        />
      </main>
      <style jsx>{`
        .articles-intro {
          padding-bottom: 24px;
        }
        .star {
          font-size: 28px;
          vertical-align: text-top;
          /* not sure of support, so the above is an okay default! */
          vertical-align: -webkit-baseline-middle;
        }
      `}</style>
    </Layout>
  );
}
