# Glossary

Plain-language reference for the concepts this project depends on. Written to be readable by someone
who ships working software without a formal background in web internals.

---

## Hostname

The "which computer" part of a web address.

In `https://www.reddit.com/r/SaaS/comments/abc?utm=li`, the hostname is **`www.reddit.com`**.
Not the path (`/r/SaaS/comments/abc`), not the query string (`?utm=li`).

Always extract it with the browser's own parser:

```js
new URL(u).hostname        // "www.reddit.com"
```

**Never by searching the text.** `url.includes("reddit.com")` also matches
`https://evil.com/?ref=reddit.com` and `https://reddit.com.evil.com/`. When a *permission*
depends on the answer, that difference is a security hole — see
[THREAT-MODEL.md](THREAT-MODEL.md#a-pattern-worth-internalising-sloppy-matching-as-a-security-hole).

---

## CSS selector

A short pattern meaning *"find me these elements on the page"*, using the same language CSS uses for
styling.

| Selector | Means |
|---|---|
| `textarea` | every textarea |
| `#comment-box` | the element whose id is `comment-box` |
| `.char-count` | every element with class `char-count` |
| `form textarea[maxlength]` | textareas inside a form that have a `maxlength` attribute |

**Best way to learn them:** open any site's devtools console and run
`document.querySelectorAll("...")`. Instant feedback on real pages.

---

## Regex (regular expression)

A pattern for finding and extracting text.

| Pattern | Matches |
|---|---|
| `\d+` | one or more digits |
| `max(?:imum)? (\d+) characters` | "max 200 characters" *and* "maximum 200 characters", capturing `200` |

A **regex source string** is that pattern written as text (`"\\d+"`) rather than as a literal
(`/\d+/`) — which is how you would store one inside a JSON file you download.

> **Safety note worth teaching alongside:** a regex can be made to run catastrophically slowly on
> hostile input (known as ReDoS). Anything that applies a regex to untrusted text needs a length cap
> on the input and, ideally, a step budget.

---

## Zod validation

A library that checks data has the shape you expect **at runtime**.

TypeScript checks types while you are *writing* code, then vanishes when the code *runs*. So
anything arriving from the network is completely unchecked by TypeScript. Zod fills that gap:

```ts
const Rule = z.object({ host: z.string(), selector: z.string() });
Rule.parse(whateverWeDownloaded);   // throws if it isn't that shape
```

**The rule to teach:** validate anything crossing a trust boundary: network responses (such as the
live site policy), messages from a web page, and stored data written by an older version of your
own code.

---

## DOM

The **D**ocument **O**bject **M**odel: the live tree of elements the browser builds from HTML.

This is what your code actually reads and changes — *not* the original HTML source text. It matters
because modern sites build most of their content with JavaScript after the page loads, so "view
source" and "what's actually on the page" are often completely different things.

---

## Content script

Your code, injected into **someone else's page**.

It shares that page's DOM — it can read and change what's on screen — but it lives in a separate
JavaScript world, so it cannot see the page's own variables and functions (and the page cannot see
its). That isolation is a safety feature.

Content scripts can be declared up front in the manifest, or registered **at runtime** once the user
grants permission for a site. This project uses the runtime form, which is what lets one extension
serve many apps without a new release for each.

---

## Service worker

The extension's background brain. It starts and stops **on its own**.

In Manifest V3 the background script is *not* always running — the browser shuts it down after
roughly 30 seconds of idleness and restarts it on the next event. **Any variable you kept in memory
is gone.**

```js
let counter = 0;   // silently resets to 0 at unpredictable times
```

So all persistent state must live in `chrome.storage`. This is the single most common source of
mysterious extension bugs.

---

## Manifest

The extension's declaration file: its name, version, what permissions it wants, and which scripts
run where. The browser reads it at install time, and the user-facing permission prompt is generated
from it.

Two fields matter enormously here:

- **`host_permissions`** — *"At install, give me permanent access to these sites and never ask
  again."* Listing `https://*/*` produces the notorious "read and change all your data on all
  websites" prompt.
- **`optional_host_permissions`** — *"I might ask for these later, one at a time, and the browser
  will prompt each time."* **Nothing is granted at install.** This project uses this form.

---

## CORS

**C**ross-**O**rigin **R**esource **S**haring — the browser rule that a web page may only make
requests to its own domain, unless the other domain explicitly permits it.

That rule is what stops `evil.com` from silently reading your webmail from inside its own page.

Extensions are **exempt** for sites they hold permission for. So an extension that offered pages a
*"give me any URL and I'll fetch it"* service would hand every connected website a way around the
browser's rule: a **general-purpose CORS bypass**. This is why C4br offers no general fetch at all.

---

## Migration (of stored data)

A small function that converts data saved by an older version of your code into the shape the new
version expects.

Concrete example: v1 stores `limits.max = 2`. In v2 you make limits per-conversation:
`limits.perThread.max = 2`. Everyone who installed v1 still has the old shape sitting in their
browser.

Without a migration, v2 code reads `limits.perThread` → `undefined` → it crashes, or worse, treats
"undefined" as *no limit*. With one, the update sees "you're on v1", runs the 1→2 conversion, and
the data is correct.

Build this **before** you need it. Storing a version number from day one costs nothing; retrofitting
one after users have data is painful.

---

## Mutex

A queue that allows one writer at a time.

Two tabs trigger an action at the same instant. Both read `counter = 5`. Both write `counter = 6`.
One action was never counted — and if that counter is enforcing "maximum 2 messages", you just broke
a promise to the user.

A "promise-chained mutex" is simply how you build that queue in JavaScript: each new write waits on
the previous one's promise before it runs.


---

## Gateway

The tiny part of the extension that lives inside a CompeteR app's tab (for example
`ext.competer.xyz`). It passes messages between the page and the extension's background, and adds
nothing. It is the only door a website has to the extension.

> **Not the "bridge".** In CompeteR, *bridge* means the Telegram bot and Mini App container
> (Competer-TG-bot, the `bridge` service in CompeteR-2's production compose, and the old
> `extension/content/app_bridge.js` in CompeteR-2). C4br never uses that word for its own parts.

---

## Grade (G0, G1, G2)

How far the extension may go on one site.

| Grade | Meaning |
|---|---|
| **G0** | Read the page only |
| **G1** | Fill the box; **you** click the site's Post button |
| **G2** | Click Post for an item you approved word for word, for that exact place (from the second release) |

The effective grade is the lowest of the bundled site policy, the live site policy and your own
setting.

---

## Approval

Your yes to **one exact text for one exact destination**, given with the Approve button in
`ext.competer.xyz` or in a Telegram Mini App card. From the second release it is signed by the
panel's server and checked by the extension before anything is posted. A chat reply ("ok") is never
an approval.

---

## Site policy

The per-hostname rules the extension follows: blocked or not, maximum grade, daily cap and minimum
spacing. A **bundled** copy ships in each release and is the ceiling. A **live** copy from
`ext.competer.xyz` can only tighten it or add recommended destinations. See
[PLAN.md](PLAN.md#site-policy-c9).

---

## Adapter

A small module that knows one site: where its compose box is, where its character counter sits, and
where the community rules are shown. `generic` handles any page; `discourse` handles every forum
running the Discourse software.

---

## AMO

**addons.mozilla.org**, Mozilla's add-on store. It also signs every Firefox extension; even one that
is not publicly listed ("unlisted") must be signed there to install permanently.

---

## `data_collection_permissions`

The key in a Firefox extension's manifest (`browser_specific_settings.gecko.data_collection_permissions`)
in which the extension declares what kinds of personal data it sends off the device. Mozilla's
categories include `websiteContent` (text of pages), `personallyIdentifyingInfo` (names, profiles),
`personalCommunications` (messages) and `websiteActivity` (what you do on sites). Firefox shows the
declaration at install, and AMO refuses new extensions without it.

---

## Minify

To compress code into short, unreadable one-liners to save bytes. Reviewers must read an extension's
code, so C4br's Firefox build is **not** minified, and the source is uploaded with a build script.

---

## AEO

**Answer Engine Optimization**: making sure AI assistants (ChatGPT, Claude, Perplexity, Gemini,
Google's AI answers) mention your brand and cite your pages. Also called GEO or LLMO. It is the
reason "answer where the question is asked" is a core use case: AI answers cite community threads.
