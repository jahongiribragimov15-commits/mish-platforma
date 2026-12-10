# MIŞ (mish.uz)

Classifieds platform (jobs, housing, auto, market, building, services, online shops) for Uzbekistan.
Installable PWA, also shipped to Play Market as a TWA. Next.js 15 App Router, React 19,
plain JavaScript (no TypeScript), plain CSS (no Tailwind), Supabase, Telegram bot/login.

## Communication

- Reply in the language of the user's latest message (usually Uzbek Cyrillic or Russian).
- Code comments are written in Uzbek Cyrillic. Keep that style.

## Commands

- `npm run build` is the main verification step. There are no tests and no linter.
- Preview servers are defined in `.claude/launch.json`: `mish-dev` (3124), `mish-prod` (3123, needs a build).
- `node scripts/dark-css.mjs` regenerates `app/theme-dark.css` from `app/globals.css`.
- `npm run gen-icons` regenerates app icons.

## Layout

- `app/`: pages and `app/api/**/route.js` handlers. `app/page.js` renders `components/App.js` (client shell).
- `components/`: UI. Admin screens are `Admin*.js`, used by `app/admin/page.js`.
- `lib/`: shared and client code. `lib/server/`: server-only helpers.
- `lib/store.js`: global client state (React context, persisted in localStorage `mish_state_v3`).
- `lib/telegramServer.js`: `supaConfig()` and `supaFetch()`, the server's REST access to Supabase.
- `lib/supabase.js`: browser Supabase client (anon key).
- `public/sw.js`: service worker. It caches nothing (network only, inline offline page); keep it that way.
- Listing types are in `lib/categories.js`; «MIŞ Servis» kinds are in `lib/services.js`.
- Media is compressed in the browser (`lib/image.js`, `lib/video.js`). List screens use `lib/swr.js`.

## API route conventions

Follow `app/api/likes/route.js`.

- `export const dynamic = 'force-dynamic'`.
- Helpers from `@/lib/server/session`: `getIdentity`, `fail`, `rateLimit` (always `await`), `secureServer`, `isId`, `clip`, `safeImage`.
- Writes: check `secureServer()`, then identity, then rate limit, then validate input, then check ownership on the server.
- Identity is either a Supabase bearer token (Google/email) or the HMAC session (`x-mish-session` header / `mish_session` cookie) for Telegram and phone.
- Encode every value put into a PostgREST query string (`encodeURIComponent`).
- A missing table or column (migration not run yet) should degrade to a `*_not_ready` error, not a crash.

## UI conventions

- Every user-visible string goes through `t()`. Four languages: `lat` (default), `cyr`, `ru`, `en`.
  New strings go in the newest `lib/i18nV*.js` as `[uz-latin, ru, en]`; Cyrillic is transliterated
  automatically (add brand/technical words to `KEEP` there). A new file must be merged in `lib/i18n.js`.
- CSS: `app/globals.css` plus per-release layers (`v14.css`, `v16.css`, `v161.css`, `v163.css`, `v164.css`, `v165.css`, `v166.css`, `v17.css`, `v18.css`, `v1_2.css`, `v1_2_1.css`), imported in `app/layout.js`.
- Check both themes (`data-theme="dark"`). Rerun the dark-css script after editing `globals.css`;
  do not hand-edit `theme-dark.css`.
- Design for phones first.

## Database

- Since v1.3 the database is **self-hosted Supabase on the Tashkent server** (`https://api.mish.uz`,
  `/opt/supabase`, Docker; Studio is off). There is no cloud SQL Editor: new SQL is run with
  `docker exec -i supabase-db psql -U postgres -d postgres < supabase_vN.sql` on the server.
- `MISH_APP_SECRET` (see `lib/server/appSecret.js`) must keep the old cloud service key forever:
  sessions, vault PINs and OTP hashes are signed with it.
- SQL is run **by hand** (by the user, or on the server when asked). Order: `supabase_schema`, `_update`,
  `_shops`, `_v8`, `_v9`, `_v10`, `_v11`, `_v13`, `_v14`, `_v15`, `_v16`, `_v16_1`, `_v16_3`, `_v16_8`, `_v17`, `_v18`, `_v18_2`, `_v19`, `_v19_1`, `_v19_2`, `_v1_2`, `_v1_2_1`.
- For a schema change, add a new `supabase_vN.sql`: re-runnable, wrapped in `begin; … commit;`,
  with RLS considered. Never edit a migration that was already run. Tell the user to run it.

## Security rules

- Never print, commit or send values from `.env.local`. Variable names are fine.
- `SUPABASE_SERVICE_ROLE_KEY`, bot tokens and `ADMIN_PASSWORD` are server-only; never prefix them `NEXT_PUBLIC_`.
- No hardcoded password or key fallbacks in code.
- Do not trust the client (localStorage, uid or owner flags in the request body).
- Do not run security scans against the live site or Supabase project without the user's explicit request.

## Releases and git

- A release is `vN`: branch `vN-short-name`, commit `vN: summary`, PR to `main`.
- Commit or push only when asked.

## Project skills (`.claude/skills/`)

- `fix-security-vulnerabilities-with-strix`: remediation guide for Strix findings. The Strix CLI (needs Docker and an LLM key) is not installed.
- `agent-reach`: manual only (`/agent-reach`); its CLI is not installed.

Free-model fallback when Claude limits run out: `docs/freellm-fallback.md` (never the default).
