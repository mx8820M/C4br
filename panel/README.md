# ext.competer.xyz: the C4br panel (extension controls)

The open part of the CompeteR module that drives the C4br browser extension: the page that finds and
connects the extension, the site policy it obeys, and the endpoint it reads that policy from.
Everything else on `ext.competer.xyz` (channels, outbound, sources, Q&A …) is the private
**C4ext** app. Both are served on **one origin**, so the extension's gateway works on every page
(`src/lib/panel-apps.ts`, `../deploy/nginx-ext.competer.xyz.conf`).

Built like CompeteR-TG: its own container, CompeteR-2's login (the session cookie is shared on
`.competer.xyz`), and `ext_` tables in CompeteR-2's Supabase project. Next.js 14, Mantine 7, SWR, zod.

```bash
npm install
npm run dev        # http://localhost:3000/extension; /admin needs NEXT_PUBLIC_COMPETER_URL and a session
npm test && npm run typecheck && npm run lint && npm run build
```

A production build loads its assets from `/_c4br/_next/…` (`next.config.mjs`), which nginx maps
back to `/_next/…`; run it behind nginx, or use `npm run dev` locally.

## Pages and routes

| Path | What | Who |
|---|---|---|
| `/extension` | Finds the extension in this browser, connects (its consent window), shows the session and allowed sites; signed in: **Save my sites** / **Restore** / **Forget** (`ext_user_sites`) | anyone |
| `/admin/site-policy` | The live site policy: entries and their change history | `ADMIN_EMAILS` |
| `/api/public/site-policy` | What the extension fetches every 48 hours: tighten-only, no user data. Curated destinations of kinds the extension does not know are published as `other` | public |
| `/api/admin/site-policy[/id]` | Create, update, delete entries; every change records who, when and why | `ADMIN_EMAILS` |
| `/api/sites` | The user's saved sites (RLS, the user's own session) | signed in |
| `/api/me`, `/api/health` | For a standalone run; in production nginx sends them to C4ext, which has the same routes | |

| File | What |
|---|---|
| `src/lib/panel-apps.ts` | Which app serves which path; its test checks the nginx config agrees |
| `src/lib/c4br/client.ts` | Talks to the extension through its gateway (`postMessage`, replies paired by id) |
| `src/lib/outbound/` | Saved sites and the `recommended` list (tests use the extension's own parser) |
| `src/lib/site-policy/` | Input validation and the public document; a test parses it with the extension's own parser |
| `src/middleware.ts`, `src/lib/supabase/*`, `src/lib/auth/*`, `src/components/layout/*` | Copied from CompeteR-TG (headers say so) |

### Mirrored in C4ext

These files are byte-for-byte the same in C4ext (its CI diffs them against this repository's
`main`). Change them here and there in one pair of PRs: `src/lib/panel-apps.ts`,
`src/lib/c4br/client.ts`, `src/lib/c4br/useExtension.ts`, `src/lib/site-policy/index.ts`,
`src/lib/server/site-policy.ts`, `src/lib/supabase/{admin,client,cookies,server}.ts`,
`src/lib/auth/{admin,require-admin,session}.ts`, `src/lib/{competer,video-url}.ts`,
`src/components/layout/{AppShell,AppSwitch,PanelLink,ProviderLogo,ScrambleText,Sidebar,SidebarFooter,SideMenu,SideMenuFooter,UserMenu}.tsx`,
`src/components/providers/{AuthProvider,ThemeProvider}.tsx`,
`src/components/ui/{InfoTip,PageHeader,SectionHeader,TapTip}.tsx`,
`src/hooks/{useCurrentUser,useNavSummary}.ts`, `src/lib/nav/{connections,count,counts,menu,summary}.ts`,
`src/lib/ui/{scramble,tone}.ts`, `src/app/globals.css`, `src/theme.ts`.

The look (theme, styles, small components) is C422's, and the side menu is the same component as in
CompeteR-TG. The menu's pages are `src/lib/nav/menu.ts`; its numbers and connections come from C4ext's
`GET /api/nav/summary`, so a panel running alone shows the menu without them.

## Deploy

See [../deploy/README.md](../deploy/README.md): the values to collect, the order, and the
`ext_panel` service in CompeteR-2's production compose. The image is `l1toshareip/c4br`
(private), published by `.github/workflows/panel-image.yml`.
