// v17: «Sign in with Apple» учун Supabase'га қўйиладиган Secret Key (ES256 JWT) ясаш.
// Ишлатиш: node scripts/apple-secret.mjs   (.env.local'даги APPLE_* ўзгарувчилардан ўқийди)
// Натижа фақат экранга чиқади — ҳеч қаерга юборилмайди ва сақланмайди. Муддати 180 кун.
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'

function loadEnv(file) {
  const out = {}
  if (!fs.existsSync(file)) return out
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line)
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
  return out
}

const env = { ...loadEnv(path.resolve('.env.local')), ...process.env }
const teamId = env.APPLE_TEAM_ID
const keyId = env.APPLE_KEY_ID
const clientId = env.APPLE_SERVICES_ID
let key = (env.APPLE_PRIVATE_KEY || '').replace(/\\n/g, '\n')
if (!key && env.APPLE_PRIVATE_KEY_PATH) key = fs.readFileSync(path.resolve(env.APPLE_PRIVATE_KEY_PATH), 'utf8')

const missing = [['APPLE_TEAM_ID', teamId], ['APPLE_KEY_ID', keyId], ['APPLE_SERVICES_ID', clientId], ['APPLE_PRIVATE_KEY', key]].filter(([, v]) => !v).map(([k]) => k)
if (missing.length) {
  console.error('Етишмаяпти: ' + missing.join(', ') + ' (.env.example га қаранг)')
  process.exit(1)
}

const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url')
const now = Math.floor(Date.now() / 1000)
const head = b64({ alg: 'ES256', kid: keyId, typ: 'JWT' })
const body = b64({ iss: teamId, iat: now, exp: now + 180 * 86400, aud: 'https://appleid.apple.com', sub: clientId })
const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')

console.log('\nSupabase → Authentication → Providers → Apple → Secret Key:\n')
console.log(`${head}.${body}.${sig}`)
console.log('\nМуддати: ' + new Date((now + 180 * 86400) * 1000).toISOString().slice(0, 10) + ' — шу санагача янгиланг.\n')
