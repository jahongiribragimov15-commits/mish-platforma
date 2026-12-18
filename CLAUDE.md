# MIŞ (mish.uz)

Classifieds platform (jobs, housing, auto, market, building, services, online shops) for Uzbekistan.
Installable PWA, also shipped to Play Market as a TWA. Next.js 15 App Router, React 19,
plain JavaScript (no TypeScript), plain CSS (no Tailwind), Supabase, Telegram bot/login.

## Architecture (v1.3+)

```
Browser / PWA / TWA (uz.mish.twa)
  ├─ https://www.mish.uz ── Vercel (Next.js; functions pinned to fra1 in vercel.json)
  │                           └─ supaFetch() with SUPABASE_SERVICE_ROLE_KEY ─┐
  └─ https://api.mish.uz (anon key: Auth, Realtime, public Storage) ─────────┤
                                                                            ▼
     Tashkent server (Servercore, Ubuntu 24.04, 1 vCPU / 2 GB + 4 GB swap, TAS-IX)
     ufw 22/80/443 → Caddy (Let's Encrypt) → Envoy 127.0.0.1:8000 → GoTrue · PostgREST ·
     Realtime · Storage (file backend) · imgproxy · Postgres 17   (/opt/supabase, Docker)
```

- Self-hosted Supabase, trimmed: Studio, postgres-meta, Edge Functions and Supavisor are off
  (compose profile `extra`). Postgres listens on 127.0.0.1 only; reach it through SSH.
- SSH: `root@api.mish.uz`, key only. Server secrets live in `/opt/supabase/.env` (never print it).
- DNS for mish.uz is at billur.com (ns1–ns4). After any DNS change, check that all four
  nameservers answer before relying on it (ns3/ns4 lagged during the v1.3 move).
- Vercel env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
  `MISH_APP_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (Web Push; changing them cancels every subscription), Telegram/VerifyWay/Gemini keys, `ADMIN_PASSWORD`. `NEXT_PUBLIC_*` need a redeploy.
- Server load matters: every new query, Realtime channel or upload runs on a 2 GB box.

## Communication

- Speak Uzbek, in the script the user writes (usually Cyrillic). Use Russian only if the user writes Russian.
- Short and clear: plain words, short sentences, the answer first. Explain a technical term in a
  few words the first time it appears. No long preambles or repeated summaries.
- Code comments are written in Uzbek Cyrillic. Keep that style.
- Reports are short, in three parts: what was done, the test result, what is left.

## Working rules

- Database or server change (SQL, Storage bucket settings, Docker, Caddy, systemd, anything on
  api.mish.uz): show the plan first and do not start without the user's explicit OK.
- Code change: give a short plan (3–5 lines: what changes, which files, effect on DB and UI, risk) and
  proceed. Other risky changes (auth, deleting data, payments) also wait for the user's OK.
- After every code change run `npm run build` and report the result. Do not call work done while
  the build fails.
- New idea or feature from the user → consult the `advisor` agent first (2 options, DB impact, UI).
- Before a release to mish.uz or Play Market → run the `release-qa` agent and show its GO/NO-GO.

## Commands

- `npm run build` is the main verification step. There are no tests and no linter.
- Preview servers are defined in `.claude/launch.json`: `mish-dev` (3124), `mish-prod` (3123, needs a build).
- `node scripts/dark-css.mjs` regenerates `app/theme-dark.css` from `app/globals.css`.
- `npm run gen-icons` regenerates app icons.
- Nightly database + Storage backup (restic → Servercore S3 uz-2, 03:00 Tashkent): `docs/backup.md`, scripts in `scripts/backup/`.

## Layout

- `app/`: pages and `app/api/**/route.js` handlers. `app/page.js` renders `components/App.js` (client shell).
- `components/`: UI. Admin screens are `Admin*.js`, used by `app/admin/page.js`.
- `lib/`: shared and client code. `lib/server/`: server-only helpers.
- `lib/store.js`: global client state (React context, persisted in localStorage `mish_state_v3`).
- `lib/telegramServer.js`: `supaConfig()` and `supaFetch()`, the server's REST access to Supabase.
- `lib/supabase.js`: browser Supabase client (anon key).
- `public/sw.js`: service worker (v1.7 offline cache + v1.6 push). It caches the page shell (`/`, `/shops` stale-while-revalidate; `/shop/*`, `/listing/*` network-first), `_next/static` and public images. Rules to keep: an HTML page is stored only after ALL its JS/CSS files are stored; API responses and `/admin` are never cached; off in dev (`/sw.js?dev`).
- `lib/localdb.js`: IndexedDB copy of lists, inbox, contacts and the last 30 chats, per account; wiped on sign-out. Never store vault (`saved`), hidden chats or admin data there. `lib/net.js`: offline state (`useOffline`, `useOnline`).
- `components/PeerProfile.js` + `app/api/chat/peer`: chat partner profile. `lib/server/presence.js`: last-active time (`user_presence`), written with the inbox request.
- `lib/outbox.js`: chat send queue (message shown at once, upload and write in the background). `lib/push.js` / `lib/server/push.js` + `notify.js`: Web Push; the push text never contains message content.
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
- CSS: `app/globals.css` plus per-release layers (`v14.css`, `v16.css`, `v161.css`, `v163.css`, `v164.css`, `v165.css`, `v166.css`, `v17.css`, `v18.css`, `v1_2.css`, `v1_2_1.css`, `v1_4.css`, `v1_5.css`, `v1_6.css`, `v1_7.css`), imported in `app/layout.js`.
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
  `_shops`, `_v8`, `_v9`, `_v10`, `_v11`, `_v13`, `_v14`, `_v15`, `_v16`, `_v16_1`, `_v16_3`, `_v16_8`, `_v17`, `_v18`, `_v18_2`, `_v19`, `_v19_1`, `_v19_2`, `_v1_2`, `_v1_2_1`, `_v1_3_1`, `_v1_3_2`, `_v1_4`, `_v1_4_1`, `_v1_5`, `_v1_6`, `_v1_7`, `_v1_8`, `_v1_8_1`, `_v1_8_3`, `_v1_8_5`, `_v1_8_6`, `_v1_8_7`.
- Since v1.8 anon/authenticated get NO automatic rights on new public tables or functions: grant them by hand (plus an RLS policy) only where the browser needs it.
- For a schema change, add a new `supabase_vN.sql`: re-runnable, wrapped in `begin; … commit;`,
  with RLS considered. Never edit a migration that was already run. Tell the user to run it.

## Security rules

- Never print, commit or send values from `.env.local`. Variable names are fine.
- `SUPABASE_SERVICE_ROLE_KEY`, bot tokens and `ADMIN_PASSWORD` are server-only; never prefix them `NEXT_PUBLIC_`.
- No hardcoded password or key fallbacks in code.
- Do not trust the client (localStorage, uid or owner flags in the request body).
- Do not run security scans against the live site or Supabase project without the user's explicit request.
- Never write secrets (keys, passwords, tokens) in chat, even one the user pasted; name the variable instead.
- AI guard (v1.8.6, `docs/ai-guard.md`): dangerous commands are blocked by `~/.claude/hooks/ai-guard.mjs` (source `scripts/ai-guard/`). Read the live DB with `mish-ro-psql` (role `mish_readonly`), not `supabase_admin`. Non-root SSH user: `mish` (sudo asks for a password).

## Releases and git

- A release is `vN`: branch `vN-short-name`, commit `vN: summary`, merged into `main`.
- When a code change passes its checks (`npm run build`, and `release-qa` GO for a release), commit it and
  merge it into `main` yourself, without asking. Pushing `main` deploys mish.uz. Commit only the files of
  that change, never `.env*` or key files. DB and server changes still need the OK above.

## Project agents (`.claude/agents/`)

- `advisor` (Маслаҳатчи): read-only. For a new idea it returns 2 options with DB impact, UI sketch,
  effort and risks, in Uzbek. It never writes code.
- `release-qa` (Текширувчи): pre-release check for mish.uz and Play Market (.aab / TWA): build,
  security, speed, live smoke test, Play requirements. Returns GO / NO-GO. It never fixes or deploys.

## Project skills (`.claude/skills/`)

- `fix-security-vulnerabilities-with-strix`: remediation guide for Strix findings. The Strix CLI (needs Docker and an LLM key) is not installed.
- `agent-reach`: manual only (`/agent-reach`); its CLI is not installed.

Free-model fallback when Claude limits run out: `docs/freellm-fallback.md` (never the default).
