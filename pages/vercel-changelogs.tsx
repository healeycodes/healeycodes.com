import changelogs from "../data/vercel-changelogs.json";
import Layout from "../components/layout";
import PostList from "../components/postList";

type Changelog = { title: string, link: string, date: string, description: string };

export default function VercelChangelogs() {
  const title = `Vercel Changelogs`;
  return (
    <Layout title={title} description="Vercel changelogs I've been an author on.">
      <h1>{title}</h1>
      <main>
        <p className="changelogs-intro">
          Most of my work at Vercel is infrastructure-related and so a lot of it is <i>not</i> public facing. But some is! And I wanted to keep a note of all the changelogs I've been an author on.
        </p>
        <PostList
          entries={(changelogs as Changelog[]).map((changelog) => ({
            href: changelog.link,
            title: changelog.title,
            description: changelog.description,
            date: changelog.date,
            external: true,
            quote: true,
          }))}
          showYears={true}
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
