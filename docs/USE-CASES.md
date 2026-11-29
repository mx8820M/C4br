# Use cases

What each release does for a user. Kept deliberately short: the plan focuses on the technology
(grades, the site policy, adapters), and use cases are added only when that technology exists for
them. Parked ideas are in [IDEAS.md](IDEAS.md).

All use cases are driven from **`ext.competer.xyz`** unless stated otherwise. Every one of them also
works without the extension, by copying the text and opening the site yourself.

## R1: v0.1, the first Firefox listing (grade G1: the extension fills, you click Post)

| # | Use case | What the extension does |
|---|---|---|
| **P1** | **Cross-post kit.** After a post goes out in CompeteR-2 ("Promote this post"), the panel suggests outbound channels the user set up or picked from curated destinations: subreddits, Indie Hackers, Product Hunt discussions, Discourse forums. It drafts a version for each in that channel's tone | It opens each destination, shows the community's rules and the box's character limit, and fills the approved draft |
| **P2** | **Answer where the question is asked.** The user opens, or pastes the link of, a thread their post or product answers. The panel drafts a reply that helps on its own and links only where the rules allow | It reads the thread and the rules (G0) for drafting, then fills the reply (G1). AI answers cite community threads, so this is the core AEO move |
| **P4** | **Directories and listings.** SaaS directories, alternatives sites, newsletter "submit a link" forms, podcast-guest forms, calls for papers, filled from the brand profile | It finds the form's fields and limits and fills them; the user reviews and submits |

Supporting technology in R1, not use cases on their own:
- **Character limits** of any box, from the live counter first.
- **The activity view** in the popup and in the panel.
- **The outbound actions tab** with Approve, ready for R2.

## R2 (grade G2 becomes available)

- **The same P1, P2 and P4, posted for you after approval:** approve word for word in the panel or a
  Mini App card. The extension then posts while your browser is open, with a two-minute cancel
  window. Only on hostnames whose site policy allows G2 (directories and forms first).
- **A Telegram channel style** in CompeteR-TG's account settings.

## R3 (capture and context, read-only adapters for native providers)

| # | Use case | Grade | App |
|---|---|---|---|
| K1 | **Save any page as source** for a post, handed to CompeteR-2's `/api/ai/posts-from-article` through the CompeteR tab | G0 | CompeteR-2 |
| K3 | **Comment from where you are:** a LinkedIn post is read, and a comment draft is made in CompeteR-2. CompeteR posts it natively, or you paste it | G0 | CompeteR-2 |
| K4 | **LinkedIn composer:** CompeteR-2 #46 (open LinkedIn with the draft). Prefill here would be G1 and needs a release that raises LinkedIn from G0. Decided then, not now | G0 → G1? | CompeteR-2 |
| K5 | **Save a profile or company** as a lead or competitor | G0 | CompeteR-2 |
| K6 | **Telegram Web:** folders, address book and channels, which Unipile can't reach | G0 | CompeteR-TG |

Plus a generic **task intake**, so other CompeteR modules and tools (for example an AEO tracker) can
hand tasks to the extension.

---

## Never

These are said publicly as part of the trust story, and the code and site policy enforce them.

| Never | What it means |
|---|---|
| **Text nobody approved** | Nothing is posted that a person hasn't seen word for word, for that exact place. No AI writing and posting on its own |
| **Bulk DMs** | Never many messages in one go. Direct messages aren't an extension feature at all; where CompeteR sends them natively, they go one at a time within caps |
| **Account pools** | No running many bought or shared accounts to look like many different people |
| **Asking for votes or upvotes** | No "please upvote" posts and no vote rings. Reddit, Product Hunt and Hacker News ban both |
| **Auto-joining groups** | The extension never joins a community, subreddit or group by itself |
| **Cookie forwarding** | It never copies a site's login cookie and sends it to a server |
| **Server-side use of your logins** | No server ever acts as you with your session. The extension acts only inside your own browser, while you're there |
