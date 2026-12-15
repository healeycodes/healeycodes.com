import ms from 'ms'

const MAX_ATTEMPTS = 4
const MAX_WAIT_MS = 30_000

const sleep = (time: number) => new Promise((resolve) => setTimeout(resolve, time))

const headers: Record<string, string> = { Accept: 'application/vnd.github+json' }
// Optional: CI passes its built-in token. Builds work without it.
if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
}

// Unauthenticated GitHub API requests can fail transiently (5xx, network errors)
// or be rate limited (403/429). Retry with exponential backoff, honoring
// Retry-After / X-RateLimit-Reset when they ask for a short wait.
async function fetchJSON<T>(url: string): Promise<T> {
    let lastError: unknown
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        let wait = 1000 * 2 ** (attempt - 1) // 1s, 2s, 4s
        try {
            const res = await fetch(url, { headers })
            if (res.ok) {
                return await res.json() as T
            }
            lastError = new Error(`GitHub API ${res.status} for ${url}: ${await res.text()}`)
            const retryable = res.status === 403 || res.status === 429 || res.status >= 500
            if (!retryable) {
                break
            }
            const retryAfter = Number(res.headers.get('retry-after'))
            const resetAt = Number(res.headers.get('x-ratelimit-reset')) * 1000
            if (retryAfter > 0) {
                wait = retryAfter * 1000
            } else if (res.headers.get('x-ratelimit-remaining') === '0' && resetAt > 0) {
                wait = resetAt - Date.now()
            }
            if (wait > MAX_WAIT_MS) {
                // e.g. hourly rate limit exhausted: waiting won't help within a build
                break
            }
        } catch (err) {
            lastError = err
        }
        if (attempt < MAX_ATTEMPTS) {
            console.warn(`GitHub API request failed (attempt ${attempt}/${MAX_ATTEMPTS}), retrying in ${wait}ms: ${url}`)
            await sleep(Math.max(wait, 0))
        }
    }
    throw lastError
}

type GitHubUser = { public_repos: number }
type GitHubRepo = { stargazers_count: number, pushed_at: string }

// Inspired by: https://gist.github.com/yyx990803/7745157
async function statCounter(username: string) {
    const res = await fetchJSON<GitHubUser>(`https://api.github.com/users/${username}`)
    if (!res.public_repos) {
        throw new Error(`no public repositories, or an error..\n\n${JSON.stringify(res)}`)
    }

    let totalStars = 0
    let mostRecentPush = new Date(1970)
    const pages = Math.ceil(res.public_repos / 100)
    let i = pages;

    while (i--) {
        const repositories = await fetchJSON<GitHubRepo[]>(`https://api.github.com/users/${username}/repos?per_page=100&page=${i + 1}`)
        repositories.forEach(repo => {
            totalStars += repo.stargazers_count
            const pushedAt = new Date(repo.pushed_at)
            if (pushedAt > mostRecentPush) {
                mostRecentPush = pushedAt
            }
        })
    }

    const mostRecentPushFormatted = ms(Math.abs(Date.now() - mostRecentPush.getTime()), { long: true })
    return { totalStars, mostRecentPushFormatted }
}

export { statCounter }
