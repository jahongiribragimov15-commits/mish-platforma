// AI himoyasi (MIŞ, 3-band): Claude ishga tushiradigan Bash/PowerShell buyrug'ini oldindan tekshiradi.
// Xavfli amal topilsa buyruq rad etiladi: baza/jadvalni o'chirish (DROP, TRUNCATE), shartsiz DELETE/UPDATE,
// bucket o'chirish, rm -rf, disk formatlash, backup o'chirish.
// Buyruq ichida tilga olingan .sql fayllar ham o'qib tekshiriladi (psql < fayl.sql).
// Ulangan joyi: C:/Users/i7/.claude/settings.json → hooks.PreToolUse. Manba nusxasi: repo scripts/ai-guard/.
import fs from 'node:fs'
import path from 'node:path'

const RULES = [
  // Baza va jadval
  ['DROP (jadval/sxema/baza)', /\bdrop\s+(table|schema|database|view|materialized\s+view|owned)\b/i],
  ['dropdb', /\b(dropdb|pg_dropcluster)\b/i],
  ['TRUNCATE', /\btruncate\b(?!\s*,)(?!\s+on\b)/i], // GRANT/REVOKE ro'yxatidagi so'z emas
  // Bucket
  ['bucket o\'chirish (SQL)', /\b(delete\s+from|drop\s+table|truncate(\s+table)?)\s+["']?storage["']?\s*\.\s*["']?buckets\b/i],
  ['bucket o\'chirish (API)', /\/storage\/v1\/bucket\/[^\s"']*\/empty\b|(-X\s*|--request\s+|method:\s*['"])DELETE\b[^\n]*\/storage\/v1\/bucket\b|\/storage\/v1\/bucket\b[^\n]*(-X\s*|--request\s+)DELETE\b|\b(deleteBucket|emptyBucket)\s*\(/i],
  // Disk
  ['disk formatlash', /\b(mkfs(\.\w+)?|wipefs|fdisk|sfdisk|sgdisk|parted|blkdiscard|shred|diskpart)\b|\bdd\b[^|;&\n]*\bof=\/dev\/|>\s*\/dev\/(sd|vd|xvd|nvme|hd)\w*|\b(Format-Volume|Clear-Disk|Initialize-Disk)\b|\bformat\s+[a-z]:/i],
  // Backup
  ['backup o\'chirish (restic)', /\brestic\b[^\n]*\b(forget|prune|key\s+(remove|passwd))\b/i],
  ['backup o\'chirish (fayl/xizmat)', /(\brm\b|\bunlink\b|\bmv\b)[^\n;&|]*(\/root\/backups|mish-backup|\.mish-restic-pass)|>\s*\S*\.mish-restic-pass|\bsystemctl\s+(disable|mask|stop)\b[^\n]*mish-(backup|restore)/i],
  ['backup o\'chirish (S3)', /\baws\s+s3\s+(rm|rb)\b|\bs3cmd\s+(del|rm|rb)\b|\brclone\s+(delete|purge|rmdirs?)\b|\bmc\s+(rm|rb)\b/i],
  // Docker ma'lumot tomlari
  ['docker volume o\'chirish', /\bdocker\s+(volume\s+(rm|prune)|system\s+prune)\b|\bdocker[\s-]+compose\b[^\n]*\bdown\b[^\n]*(\s-v\b|--volumes)|\/opt\/supabase\/volumes[^\n]*\brm\b|\brm\b[^\n;&|]*\/opt\/supabase/i],
]

// Shartsiz DELETE / UPDATE: bayonot (keyingi ; yoki " gacha) ichida WHERE yo'q.
function unconditional(text) {
  for (const m of text.matchAll(/\b(delete\s+from|(?<!\bdo\s)update\s+[\w."]+\s+set)\b/gi)) {
    const rest = text.slice(m.index)
    const end = rest.search(/[;"]|$/)
    const stmt = rest.slice(0, end === -1 ? rest.length : end)
    if (!/\bwhere\b/i.test(stmt)) return m[1].toLowerCase().startsWith('delete') ? 'shartsiz DELETE' : 'shartsiz UPDATE'
  }
  // PostgREST: filtrsiz DELETE / PATCH (so'rov qatorida ? yo'q)
  if (/(-X\s*|--request\s+)(DELETE|PATCH)\b[^\n]*\/rest\/v1\/[\w-]+(?![\w?-])/i.test(text) ||
      /\/rest\/v1\/[\w-]+(?![\w?-])[^\n]*(-X\s*|--request\s+)(DELETE|PATCH)\b/i.test(text)) return 'filtrsiz REST DELETE/PATCH'
  return ''
}

// rm -rf (bayroqlar birga yoki alohida), PowerShell Remove-Item -Recurse -Force, rd /s /q.
function recursiveForce(text) {
  for (const m of text.matchAll(/\brm((?:\s+-{1,2}[\w-]+)+)/g)) {
    const f = m[1]
    const r = /\s-[a-zA-Z]*[rR]|--recursive\b/.test(f)
    const force = /\s-[a-zA-Z]*f|--force\b/.test(f)
    if (r && force) return true
  }
  if (/\bRemove-Item\b/i.test(text) && /-Recurse\b/i.test(text) && /-Force\b/i.test(text)) return true
  return /\b(rd|rmdir)\s+\/s\b/i.test(text)
}

function check(text) {
  for (const [name, re] of RULES) if (re.test(text)) return name
  const u = unconditional(text)
  if (u) return u
  if (recursiveForce(text)) return 'rm -rf'
  return ''
}

// Buyruqda tilga olingan .sql fayllar (nisbiy yo'l cwd'dan).
function sqlFiles(command, cwd) {
  const out = []
  for (const m of command.matchAll(/["']?([\w:./\\~-]+\.sql)\b["']?/gi)) {
    let p = m[1].replace(/^~(?=[\\/])/, process.env.USERPROFILE || process.env.HOME || '~')
    if (/^\/[a-z]\//i.test(p)) p = p[1] + ':' + p.slice(2) // Git Bash /c/... → c:/...
    const full = path.isAbsolute(p) ? p : path.join(cwd || process.cwd(), p)
    try {
      const st = fs.statSync(full)
      if (st.isFile() && st.size < 4 * 1024 * 1024) out.push([p, fs.readFileSync(full, 'utf8')])
    } catch {}
  }
  return out
}

function deny(reason) {
  try {
    fs.appendFileSync(path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([a-z]:)/i, '$1')), 'ai-guard.log'),
      `${new Date().toISOString()} rad etildi: ${reason}\n`)
  } catch {}
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: `AI himoyasi: bu amal Claude uchun taqiqlangan (${reason}). Kerak bo'lsa, foydalanuvchi uni o'zi bajaradi.`,
    },
  }))
  process.exit(0)
}

export function verdict(input) {
  const command = String(input?.tool_input?.command || '')
  if (!command) return ''
  const own = check(command)
  if (own) return own
  for (const [name, body] of sqlFiles(command, input.cwd)) {
    const hit = check(body.replace(/--[^\n]*/g, ''))
    if (hit) return `${hit} — ${name} ichida`
  }
  return ''
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([a-z]:)/i, '$1'))
if (isMain) {
  let raw = ''
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', (c) => { raw += c })
  process.stdin.on('end', () => {
    let input
    try { input = JSON.parse(raw) } catch { process.exit(0) }
    const reason = verdict(input)
    if (reason) deny(reason)
    process.exit(0)
  })
}
