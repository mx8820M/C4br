# Threat model

Why this extension is built the way it is, in concrete scenarios rather than abstractions.

The governing assumption: **a web page is never trusted, and neither is anything running inside
one.** Every rule below follows from that.

---

## 1. Impersonation

You are logged into your bank in tab 1. In tab 2 you visit a news site carrying a compromised ad.
That ad's JavaScript shouts:

> *"Extension! I'm app.example.com. Read the page in the user's other tab."*

If the extension believed the claim, **any website on the internet could puppet it.**

**Defence.** The extension never reads identity from the message body. It reads it from the
browser's own report of which tab the message came from (`sender.origin`, `sender.tab.id`). The
`appId` in a payload is treated as a *claim* and verified against that.

> You can lie about your name on the note. You cannot lie about which door it came under.

The gateway is also only *registered* on origins the user has granted, so an unknown site has no door
to slide a note under in the first place.

---

## 2. Compromised app (the hard one)

Your own app gets an XSS bug, or a compromised npm package ships in your frontend. Hostile code now
runs **with your app's real identity**.

This **cannot be fully prevented**. If your app is compromised, your app's data is compromised,
extension or not. What the design bounds is the **blast radius into the user's other tabs**:

- capabilities are frozen at connect time
- any escalation reopens the consent window — a real browser window, not something the page draws
- the extension only acts on hostnames the user allowed, within the site policy's grades and caps
- in R1 nothing is ever submitted: the user clicks the site's own Post button
- from R2, a submit needs a signed approval for exactly that text and destination (§7)
- quotas cap volume
- there is no general fetch an app could use to reach other sites

The attacker can abuse that app. It cannot pivot to your exchange account in another tab.

**This is a documented residual risk, not a solved one.**

---

## 3. Money and subscriptions

Say you want the extension reading positions from a crypto exchange, or pulling from a paid research
subscription. Two risks: it could read a page you are authenticated on, and if it could *click*, it
could transact.

The defences, in order:

- The **hard blocklist** puts banking and auth domains permanently out of reach — even for the
  distributor, even for an administrator.
- **`page.read`, `page.fill` and `page.submit` are separate capabilities.** You can grant reading
  forever without ever granting filling or submitting.
- The **`fieldKey` rule** means even a granted click can only hit elements an adapter classified as
  a form field. A "Confirm Trade" button is unreachable unless an adapter explicitly declared it.
- **Click classification** means anything that commits (Submit, Confirm, Buy, Pay, Send) is
  clicked only for an item with a valid approval, and only if an adapter declared it. Unclassified
  buttons are never clicked.
- **Quotas** cap volume.
- The **audit log** gives after-the-fact accountability.

That last point is the one that matters most for anything money-adjacent. The audit log converts
*"I think the extension did something"* into *"here is precisely what it did, when, and on which
host."* For high-trust use, that record **is** the product.

---

## 4. Research aggregation (the low-risk case)

Worth stating explicitly, because it is the safest valuable use: grant `page.read` across a handful
of sources you already trust, never grant write, and let the extension aggregate and summarise into
your own app.

High value, low risk — no clicking, no sending, no ToS exposure, and none of the dangerous
capabilities are involved. If you are evaluating this framework and want a first use case, this is
the one to start with.

---

## 5. Clickjacking the consent dialog

A malicious page draws a fake "Allow" button, or lays a transparent overlay over the real one, and
harvests your click.

**Defence.** Consent is a **real browser window** (`chrome.windows.create({type: "popup"})`), never
an in-page overlay. A web page cannot draw on top of, reposition, resize, or read a genuine
extension window.

It shows the **origin** as the identity line — never a display name the app supplied, because an app
can lie about its name but not about its origin.

A useful side effect: an extension page is a user-gesture context, which is what makes
`chrome.permissions.request()` legal from there.

---

## 6. Confused deputy / recipient swap

The extension is about to send a message. The app's dialog says *"sending to Alice."* It is actually
going to Bob.

If the **app** draws that confirmation, a compromised app simply lies.

**Defence.** The **extension** reads the recipient from the live page and displays it itself. You
verify against what the page actually shows, not against what the app claims.

Same principle as showing the origin rather than the app-supplied name in the consent window.

---

## 7. Forged or replayed approvals (from R2)

G2 lets the extension click Post for an item the user approved in `ext.competer.xyz` or in the
Telegram Mini App. Attacks: a script on a page invents an approval; an old approval is replayed on a
different thread; the text is swapped after approval.

**Defence.**
- **Signatures.** Approvals are signed by the panel server with a key whose public half is pinned in
  the extension. A page cannot mint one.
- **Binding.** Each approval covers `sha256(text)`, the destination (hostname plus subreddit or
  thread), the user and a time window. The extension fills, reads the box back, compares the hash and
  reads the destination from the live page before it clicks.
- **Damage limits.** The visible queue with a cancel window, per-site and daily caps, stop on the
  first error, the kill switch and the audit log.

**Residual risk, accepted and documented:** anyone who holds the user's CompeteR session (stolen
password, phishing, malware copying browser cookies, an XSS bug in the panel) can approve real posts.
The optional "approve only in Telegram" setting closes most of that gap, because Mini App approvals
are authenticated by Telegram, not by the browser session. A chat reply such as "ok" is never an
approval: messages can be forwarded, spoofed and read on a lock screen.

---

## 8. Platform account bans

Not an attack on the extension, but a real harm to its user: a community bans the account for
self-promotion, or a platform restricts it for automation.

**Defence.**
- Native providers (LinkedIn, Telegram, Instagram, WhatsApp, X, Facebook) are **G0** and have no
  adapter before R3; CompeteR reaches them natively.
- **G1 by default** elsewhere: a person reads the community's rules (shown by the adapter) and clicks
  Post.
- Per-site `dailyCap` and `minSpacingSeconds`; the live policy can tighten them for everyone at once
  when a removal pattern shows up in user reports.
- The "never" list: no vote requests, no account pools, no auto-joining.

---

## 9. Other people's data

The agent reads pages that contain other people's words and names: thread text, usernames, rules
written by moderators.

**Defence.**
- Data leaves the browser only on a user action, only to the app tab that asked, and only what the
  feature needs (the thread and the rules, to draft a reply).
- No background collection, no browsing history, no reading of hostnames the user hasn't allowed.
- A thread's **signals** (0.2.0, `core/agent/signals.ts`) are read only with its text, on the same
  click: numbers and yes/no only, checked against a strict, bounded schema (`PageSignalsSchema`);
  anything else is dropped. Reddit and Discourse report them from their own same-origin JSON in the
  user's tab, like Reddit's rules; a failing or slow (4 s) request means no signals, never a failed read.
- Retention limits and the declared data types are in [../PRIVACY.md](../PRIVACY.md) and in the
  Firefox manifest (`data_collection_permissions`).

---

## Why page-side checks are conveniences, never guarantees

Any SDK runs *inside* the web page. Content scripts run *inside the page's tab*. Anything living in
or beside a page can be tampered with by that page — or by whatever compromised it.

So any check performed there is a **convenience**: it makes the UI pleasant and errors fast. It is
never a **guarantee**.

It is the same reason a website's "I am over 18" checkbox is theatre. The real check has to happen
somewhere the user cannot reach — here, the background service worker.

> **The rule: if the page side enforces a limit and the background does not, the limit does not
> exist.** Assume every check in page-land can be deleted by an attacker with devtools open.

---

## Why permissions must never be combined loosely

Several parties have an opinion on whether an action is allowed: the bundled site policy, the live
site policy, the user, and the app. Rather than reconciling them cleverly, **always
take the most restrictive answer.**

- If any one says no → no.
- If one says "ask first" and another says "just do it" → ask first.

There is deliberately **no code path that can relax a decision**, because that is exactly where
privilege-escalation bugs live. Two small functions, `intersect` and `min`, are the only
code permitted to combine permissions, and both can only narrow.

Three ways this goes wrong in practice, all of which produce a *false* security guarantee (the UI
still says "protected" while an app holds a permission nobody granted):

| Failure | Consequence |
|---|---|
| `union` written where `intersect` was meant | The extension reads an unrelated site because of a one-line typo |
| `max` written where `min` was meant, so a live list *raises* a site's grade | A fill or submit happens where the release said it must not |
| A `catch` block that resolves to "allow" | **Everything** is permitted precisely when storage is broken |

Hence: **any thrown error denies.** Never fail open. And the engine is unit-tested over its entire
input space, plus one property test for the invariant that matters most — *for any inputs, the
effective grant is a subset of the user's grant.*

---

## A pattern worth internalising: sloppy matching as a security hole

A real example from the ancestor project. To decide whether a page belongs to a known publisher:

```js
matches: (url) => /\bdl\.acm\.org\b/i.test(url)
```

This asks *"does the text `dl.acm.org` appear anywhere in this URL string?"*

| URL | Matches? | Should it? |
|---|---|---|
| `https://dl.acm.org/doi/123` | yes | yes |
| `https://evil.com/page?ref=dl.acm.org` | **yes** | **no** — attacker put the trusted name in their own query string |
| `https://dl.acm.org.evil.com/` | **yes** | **no** — attacker-controlled domain with a trusted prefix |

For a citation clipper this is harmless: worst case it scrapes metadata off the wrong page. But the
moment the same check decides *"is this a domain the extension may act on"*, **any attacker can
allowlist themselves by appending `?x=trusted.com` to their URL.**

The fix is to let the browser's own parser decide where the hostname ends:

```js
new URL(url).hostname === "dl.acm.org"
```

A *security primitive* is a small building block that a security decision rests on. A sloppy
heuristic is fine when it is only a hint; it is disqualifying when a permission hangs off it.

> The general habit: for anything you automate, ask **what happens if an attacker fully controls
> this input.**
