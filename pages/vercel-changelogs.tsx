import changelogs from "../data/vercel-changelogs.json";
import Layout from "../components/layout";
import PostList from "../components/postList";

export default function VercelChangelogs() {
  const title = `Vercel Changelogs`;
  return (
    <Layout title={title} description="Vercel changelogs I've been an author on.">
      <h1>{title}</h1>
      <main>
        <p className="changelogs-intro">
          Most of my work at Vercel is infrastructure-related and <b>so a lot of it is not public facing</b>. But some is! And I wanted to keep a note of all the changelogs I've been an author on.
        </p>
        <PostList
          entries={changelogs.entries.map((changelog) => ({
            href: changelog.link,
            title: changelog.title,
            description: changelog.description,
            date: changelog.date,
            external: true,
            quote: true,
          }))}
          showYears={true}
          dateFormat="do MMM yyyy"
        />
      </main>
      <style jsx>{`
        .changelogs-intro {
          padding-bottom: 24px;
        }
      `}</style>
    </Layout>
  );
}
