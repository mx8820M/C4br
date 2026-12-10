# Security policy

C4br acts in your browser, on sites you allowed, with your logins. A flaw here matters, and we want
to hear about it first.

## Reporting a vulnerability

**Please report privately**, not in a public issue:

- **GitHub:** this repository → **Security** → **Report a vulnerability** (private vulnerability
  reporting). Only the maintainers see it.

Include what you found, how to reproduce it (the browser and its version, the extension version
from the popup, the steps), and what an attacker could do with it. A proof of concept against a
site you own is welcome; please don't test against other people's accounts or real communities.

We will:

- confirm we received it within **3 working days**;
- tell you what we think and what we will do within **10 working days**;
- fix confirmed issues in the extension or the panel, release the fix, and credit you in the
  release notes unless you prefer not to be named.

Please give us a reasonable time to ship a fix (normally up to 90 days) before publishing details.

## In scope

- **The extension** (`extension/`): anything that lets a website, another extension or a server
  make it act without the user's consent, beyond the hostnames the user allowed, above the site
  policy's limits, or outside its audit log. [docs/THREAT-MODEL.md](docs/THREAT-MODEL.md) lists the
  attacks it is designed to withstand: a way around any of them is exactly what we want to hear.
- **The panel** (`panel/`, `ext.competer.xyz`): access to another user's data, admin pages or the
  live site policy without being an admin, injection, or a way to make the extension do more than
  the user approved.
- **The database migrations** (`supabase/`): row-level security or privilege mistakes.

## Out of scope

- The other CompeteR apps (`app.competer.xyz`, `tg.competer.xyz`): report those to the same
  maintainers, by the same private route, but they are not covered here.
- Attacks that need a compromised browser or operating system, or physical access.
- Missing hardening headers or rate limits without a concrete exploit.
- Anything that requires the user to install a modified build.

## Supported versions

Only the latest released version of the extension, and the panel as deployed at
`ext.competer.xyz`, receive fixes.
