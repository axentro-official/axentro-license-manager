import { NextRequest, NextResponse } from 'next/server'
import fs from 'node:fs'
import path from 'node:path'
import JSZip from 'jszip'

// ============================================================
// AXENTRO — تنزيل كود المشروع كامل كملف ZIP (أداة تسليم)
// بيجمّع ملفات المصدر لحظة الطلب — بدون node_modules أو قاعدة
// البيانات أو ملفات السر — جاهز للرفع على GitHub مباشرة
// (مسار تطوير فقط — معطّل تلقائيًا على الإنتاج/Vercel)
// ============================================================

// مجلدات تُستبعد في أي عمق (بيئة/بناء)
const EXCLUDED_ANYWHERE = new Set([
  'node_modules', '.next', '.git', '.zscripts', '.claude',
  '.vercel', '.turbo', '.idea', '.vscode',
])

// مجلدات تُستبعد من الجذر فقط (خاصة ببيئة التطوير)
const EXCLUDED_ROOT_ONLY = new Set([
  'db', 'examples', 'tests', 'download', 'upload',
  'tool-results', 'skills', 'agent-ctx',
])

const EXCLUDED_FILES = new Set([
  '.env', 'dev.log', 'server.log', 'Caddyfile', 'device-data-proof.png',
  '.DS_Store', '.z-ai-config', 'schema.generated.sql',
  // أداة التسليم نفسها ليست جزءًا من المنتج
  'src/app/api/download/route.ts',
])

const EXCLUDED_SUFFIX = ['.zip', '.tsbuildinfo', '.pem', '.log', '.db']

function collectFiles(dir: string, root: string, out: string[]) {
  const atRoot = dir === root
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.z-ai')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (EXCLUDED_ANYWHERE.has(entry.name)) continue
      if (atRoot && EXCLUDED_ROOT_ONLY.has(entry.name)) continue
      collectFiles(full, root, out)
    } else if (entry.isFile()) {
      const rel = path.relative(root, full)
      if (EXCLUDED_FILES.has(entry.name) || EXCLUDED_FILES.has(rel)) continue
      if (EXCLUDED_SUFFIX.some((s) => entry.name.endsWith(s))) continue
      out.push(rel)
    }
  }
}

// كاش قصير حتى لا يُعاد البناء مع كل ضغطة
let cached: { at: number; data: Uint8Array } | null = null
const CACHE_TTL = 5 * 60 * 1000

export async function GET(_req: NextRequest) {
  // أداة تسليم للتطوير فقط — لا تعمل على الإنتاج
  if (process.env.VERCEL) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  try {
    if (!cached || Date.now() - cached.at > CACHE_TTL) {
      const root = process.cwd()
      const files: string[] = []
      collectFiles(root, root, files)

      const zip = new JSZip()
      for (const rel of files) {
        zip.file(rel, fs.readFileSync(path.join(root, rel)))
      }
      const data = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
      cached = { at: Date.now(), data }
    }

    return new NextResponse(cached.data as unknown as BodyInit, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="axentro-license-manager.zip"',
        'Content-Length': String(cached.data.byteLength),
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('[download] failed:', e)
    return NextResponse.json({ error: 'تعذر تجميع الملف' }, { status: 500 })
  }
}
