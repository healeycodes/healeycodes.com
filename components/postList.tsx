import Link from "next/link";
import Date_ from "./date";
import siteConfig from '../siteConfig.json'
import { ReactElement } from "react";

const PostStar = <>
  <span className="star-container" title="star">*</span>
  <style jsx>{`
  .star-container {
    font-size: 32px;
    line-height: 0;
    color: var(--text);
    position: relative;
    top: 11px;

    margin-left: -21px;
    padding-right: 2px;
  }
  @media only screen and (max-width: ${siteConfig.LAYOUT_WIDTH}px) {
    .star-container {
      margin-left: initial;
      padding-right: initial
    }
  }
`}</style>
</>

export type PostListEntry = {
  href: string,
  title: string,
  description: string,
  date: string,
  starred?: boolean,
  // Off-site links open in a new tab and are marked with an icon.
  external?: boolean,
  // Show the description like a quote (it's someone else's text, e.g. a changelog summary).
  quote?: boolean,
}

export default function PostList({ entries, showYears = false, dateFormat }: { entries: PostListEntry[], showYears?: boolean, dateFormat?: string }) {
  const years: Record<number, PostListEntry[]> = {};
  entries.forEach(entry => {
    const entryDate = new Date(entry.date);
    if (years[entryDate.getFullYear()]) {
      years[entryDate.getFullYear()].push(entry)
    } else {
      years[entryDate.getFullYear()] = [entry]
    }
  });

  if (showYears) {
    const ret: ReactElement[] = []
    Object.keys(years)
      .map(Number)
      .sort((a, z) => z - a)
      .forEach((year, i) => {
        if (i !== 0) {
          ret.push(<h2 key={year}>{year}</h2>)
        }
        years[year].forEach(entry => {
          ret.push(<PostListItem key={entry.href} {...entry} dateFormat={dateFormat} />)
        })
      })
    return <div>{ret}</div>
  }

  return (
    <div>
      {entries.map(entry => <PostListItem key={entry.href} {...entry} starred={false} dateFormat={dateFormat} />)}
    </div>
  );
}

const ExternalIcon = <>
  <svg className="external-icon" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
    <path d="M3 1.5h5.5V7M8.5 1.5 1.5 8.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
  <style jsx>{`
    .external-icon {
      margin-left: 5px;
      vertical-align: 0.05em;
    }
  `}</style>
</>

function PostListItem({ href, title, description, date, starred = false, external = false, quote = false, dateFormat }: PostListEntry & { dateFormat?: string }) {
  return <div>
    <div className="post">
      {external ? (
        <a href={href} target="_blank">
          {title}{ExternalIcon}
        </a>
      ) : (
        <Link href={href}>
          {starred ? PostStar : null} {title}
        </Link>
      )}
      {quote ? (
        // Uses the site's global blockquote styling, with tighter spacing.
        <blockquote className="post-quote">
          <p>{description}</p>
        </blockquote>
      ) : (
        <p className="post-desc">{description}</p>
      )}
      <p className="post-date">
        <Date_ dateString={date} formatString={dateFormat} />
      </p>
    </div>
    <style jsx>{`
        .post {
          padding-bottom: 18px;
        }
        .post-desc {
          margin-top: 4px;
          margin-bottom: 0px;
        }
        .post-date {
          margin-top: 0px;
          color: var(--light-text);
        }
        .post-quote {
          margin-top: 8px;
          margin-bottom: 8px;
        }
        .post-quote > p {
          margin-top: 0px;
          margin-bottom: 0px;
        }
      `}</style>
  </div>
}
