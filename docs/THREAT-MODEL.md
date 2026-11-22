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

The bridge is also only *registered* on origins the user has granted, so an unknown site has no door
to slide a note under in the first place.

---

## 2. Compromised app (the hard one)

Your own app gets an XSS bug, or a compromised npm package ships in your frontend. Hostile code now
runs **with your app's real identity**.

This **cannot be fully prevented**. If your app is compromised, your app's data is compromised,
extension or not. What the design bounds is the **blast radius into the user's other tabs**:

- capabilities are frozen at connect time
- any escalation reopens the consent window — a real browser window, not something the page draws
- write actions require confirmation
- quotas cap volume
- `net.send` can only reach the app's own origin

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
- **`page.read` and `page.click` are separate capabilities.** You can grant reading forever without
  ever granting clicking.
- The **`fieldKey` rule** means even a granted click can only hit elements an adapter classified as
  a form field. A "Confirm Trade" button is unreachable unless an adapter explicitly declared it.
- **Click classification** puts anything that commits — Submit, Confirm, Buy, Pay, Send — behind a
  human confirmation at every autonomy level.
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

Several parties have an opinion on whether an action is allowed: the distributor's registry ceiling,
the user, the app, and possibly an administrator. Rather than reconciling them cleverly, **always
take the most restrictive answer.**

- If any one says no → no.
- If one says "ask first" and another says "just do it" → ask first.

There is deliberately **no code path that can relax a decision**, because that is exactly where
privilege-escalation bugs live. Two small functions — `intersect` and `strictest` — are the only
code permitted to combine permissions, and both can only narrow.

Three ways this goes wrong in practice, all of which produce a *false* security guarantee (the UI
still says "protected" while an app holds a permission nobody granted):

| Failure | Consequence |
|---|---|
| `union` written where `intersect` was meant | The extension reads an unrelated site because of a one-line typo |
| Tier ordering reversed, so `strictest("auto","confirm")` returns `"auto"` | A write executes without ever asking |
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

For a citation clipper this is harmless — worst case it scrapes metadata off the wrong page. But the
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
