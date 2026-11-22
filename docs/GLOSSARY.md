# Glossary

Plain-language reference for the concepts this project depends on. Written to be readable by someone
who ships working software without a formal background in web internals.

---

## Hostname

The "which computer" part of a web address.

In `https://boards.greenhouse.io/acme/jobs/123?src=li`, the hostname is **`boards.greenhouse.io`**.
Not the path (`/acme/jobs/123`), not the query string (`?src=li`).

Always extract it with the browser's own parser:

```js
new URL(u).hostname        // "boards.greenhouse.io"
```

**Never by searching the text.** `url.includes("greenhouse.io")` also matches
`https://evil.com/?ref=greenhouse.io` and `https://greenhouse.io.evil.com/`. When a *permission*
depends on the answer, that difference is a security hole — see
[THREAT-MODEL.md](THREAT-MODEL.md#a-pattern-worth-internalising-sloppy-matching-as-a-security-hole).

---

## CSS selector

A short pattern meaning *"find me these elements on the page"*, using the same language CSS uses for
styling.

| Selector | Means |
|---|---|
| `textarea` | every textarea |
| `#application_form` | the element whose id is `application_form` |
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

**The rule to teach:** validate anything crossing a trust boundary — network responses, messages
from a web page, and stored data written by an older version of your own code.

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
browser's rule — a **general-purpose CORS bypass**. This is why `net.send` in this project accepts
only a *path*, glued onto the app's own registered origin.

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
