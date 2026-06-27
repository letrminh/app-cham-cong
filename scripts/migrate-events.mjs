/**
 * Migration script cho Module B - Chấm công Sự kiện
 * Chạy: node scripts/migrate-events.mjs
 */

import https from "node:https"
import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Đọc env vars
function loadEnv() {
  const envPath = path.join(__dirname, "../.env.local")
  const text = readFileSync(envPath, "utf-8")
  const env = {}
  for (const line of text.split("\n")) {
    const [k, ...v] = line.split("=")
    if (k && v.length) env[k.trim()] = v.join("=").trim()
  }
  return env
}

const env = loadEnv()
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("❌ Thiếu SUPABASE_URL hoặc SERVICE_ROLE_KEY trong .env.local")
  process.exit(1)
}

const PROJECT_REF = SUPABASE_URL.replace("https://", "").split(".")[0]

// ─── HTTP helper ─────────────────────────────────────────────────────────────

function request(method, url, body, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url)
    const data = body ? JSON.stringify(body) : null
    const options = {
      hostname: parsed.hostname,
      port: 443,
      path: parsed.pathname + parsed.search,
      method,
      headers: {
        "apikey": SERVICE_KEY,
        "Authorization": `Bearer ${SERVICE_KEY}`,
        "Content-Type": "application/json",
        ...(data ? { "Content-Length": Buffer.byteLength(data) } : {}),
        ...extraHeaders,
      },
    }
    const req = https.request(options, (res) => {
      let out = ""
      res.on("data", chunk => out += chunk)
      res.on("end", () => {
        const ok = res.statusCode >= 200 && res.statusCode < 300
        try { resolve({ ok, status: res.statusCode, data: JSON.parse(out) }) }
        catch { resolve({ ok, status: res.statusCode, data: out }) }
      })
    })
    req.on("error", reject)
    if (data) req.write(data)
    req.end()
  })
}

// ─── Check existing columns ───────────────────────────────────────────────────

async function columnExists(table, column) {
  const r = await request(
    "GET",
    `${SUPABASE_URL}/rest/v1/${table}?select=${column}&limit=0`,
    null,
    { "Prefer": "count=none" }
  )
  // 200 = column exists, 400 = column not found
  return r.ok
}

async function tableExists(table) {
  const r = await request("GET", `${SUPABASE_URL}/rest/v1/${table}?limit=0`, null, { "Prefer": "count=none" })
  return r.status !== 404 && r.status !== 400
}

// ─── SQL execution strategies ─────────────────────────────────────────────────

async function tryMgmtAPI(sql) {
  // Requires Personal Access Token — will 401 with service_role
  const r = await request(
    "POST",
    `https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`,
    { query: sql }
  )
  return r
}

async function tryRPC(funcName, args) {
  const r = await request(
    "POST",
    `${SUPABASE_URL}/rest/v1/rpc/${funcName}`,
    args
  )
  return r
}

// ─── Migration definitions ────────────────────────────────────────────────────

const FULL_SQL = `
-- =========================================================
-- Module B: Chấm công Sự kiện
-- Migration: add missing columns & create tables if needed
-- =========================================================

-- 1. Bảng events
CREATE TABLE IF NOT EXISTS events (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title         TEXT NOT NULL,
  description   TEXT,
  category      TEXT NOT NULL DEFAULT 'other'
                CHECK (category IN ('conference','training','team_building','seminar','volunteer','other')),
  location      TEXT,
  start_at      TIMESTAMPTZ NOT NULL,
  end_at        TIMESTAMPTZ NOT NULL,
  is_mandatory  BOOLEAN NOT NULL DEFAULT false,
  qr_token      TEXT NOT NULL DEFAULT upper(substring(replace(gen_random_uuid()::text,'-',''),1,20)),
  created_by    UUID REFERENCES employees(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Thêm qr_token nếu chưa có (idempotent)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='events' AND column_name='qr_token'
  ) THEN
    ALTER TABLE events
      ADD COLUMN qr_token TEXT NOT NULL DEFAULT upper(substring(replace(gen_random_uuid()::text,'-',''),1,20));
  END IF;
END $$;

-- 2. Bảng event_participants
CREATE TABLE IF NOT EXISTS event_participants (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id          UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  employee_id       UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  rsvp_status       TEXT NOT NULL DEFAULT 'pending'
                    CHECK (rsvp_status IN ('pending','confirmed','declined')),
  attendance_status TEXT CHECK (attendance_status IN ('present','absent','late','early_leave','excused')),
  check_in_at       TIMESTAMPTZ,
  location_lat      DOUBLE PRECISION,
  location_lng      DOUBLE PRECISION,
  note              TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (event_id, employee_id)
);

-- Thêm GPS columns nếu chưa có
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='event_participants' AND column_name='location_lat'
  ) THEN
    ALTER TABLE event_participants
      ADD COLUMN location_lat DOUBLE PRECISION,
      ADD COLUMN location_lng DOUBLE PRECISION;
  END IF;
END $$;

-- Thêm excused vào constraint nếu chưa có
DO $$ BEGIN
  ALTER TABLE event_participants DROP CONSTRAINT IF EXISTS event_participants_attendance_status_check;
  ALTER TABLE event_participants ADD CONSTRAINT event_participants_attendance_status_check
    CHECK (attendance_status IN ('present','absent','late','early_leave','excused'));
EXCEPTION WHEN others THEN NULL;
END $$;

-- 3. Enable RLS
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_participants ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies
DROP POLICY IF EXISTS "Events: authenticated read" ON events;
CREATE POLICY "Events: authenticated read" ON events
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Events: admin create" ON events;
CREATE POLICY "Events: admin create" ON events
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
  );

DROP POLICY IF EXISTS "Events: admin update" ON events;
CREATE POLICY "Events: admin update" ON events
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
  );

DROP POLICY IF EXISTS "Events: admin delete" ON events;
CREATE POLICY "Events: admin delete" ON events
  FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
  );

DROP POLICY IF EXISTS "EventParticipants: read own or admin" ON event_participants;
CREATE POLICY "EventParticipants: read own or admin" ON event_participants
  FOR SELECT TO authenticated
  USING (
    employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
  );

DROP POLICY IF EXISTS "EventParticipants: insert admin" ON event_participants;
CREATE POLICY "EventParticipants: insert admin" ON event_participants
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
  );

DROP POLICY IF EXISTS "EventParticipants: update own or admin" ON event_participants;
CREATE POLICY "EventParticipants: update own or admin" ON event_participants
  FOR UPDATE TO authenticated
  USING (
    employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
  );

-- 5. Indexes
CREATE INDEX IF NOT EXISTS idx_events_start_at ON events(start_at DESC);
CREATE INDEX IF NOT EXISTS idx_event_participants_event_id ON event_participants(event_id);
CREATE INDEX IF NOT EXISTS idx_event_participants_employee_id ON event_participants(employee_id);
`

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`\n🔌 Project: ${PROJECT_REF}`)
  console.log(`🔗 URL: ${SUPABASE_URL}\n`)

  // 1. Check what needs to be done
  console.log("🔍 Kiểm tra schema hiện tại...")

  const eventsExist = await tableExists("events")
  const participantsExist = await tableExists("event_participants")
  const hasQrToken = eventsExist ? await columnExists("events", "qr_token") : false
  const hasGps = participantsExist ? await columnExists("event_participants", "location_lat") : false

  console.log(`   events table:           ${eventsExist ? "✅ tồn tại" : "❌ chưa có"}`)
  console.log(`   events.qr_token:        ${hasQrToken ? "✅ tồn tại" : "❌ cần thêm"}`)
  console.log(`   event_participants:     ${participantsExist ? "✅ tồn tại" : "❌ chưa có"}`)
  console.log(`   participants.location:  ${hasGps ? "✅ tồn tại" : "❌ cần thêm"}`)

  const allGood = eventsExist && participantsExist && hasQrToken && hasGps
  if (allGood) {
    console.log("\n✅ Schema đã đầy đủ! Không cần migration.")
    return
  }

  console.log("\n⚡ Bắt đầu chạy migration...\n")

  // 2. Try Supabase Management API (requires PAT — likely 401)
  console.log("📡 Thử Management API...")
  const mgmtResult = await tryMgmtAPI(FULL_SQL)
  if (mgmtResult.ok) {
    console.log("✅ Migration thành công qua Management API!")
    return
  }
  console.log(`   → Không thành công (${mgmtResult.status}): cần Personal Access Token`)

  // 3. Try common RPC function names
  console.log("📡 Thử RPC exec functions...")
  for (const fn of ["exec_sql", "execute_sql", "run_sql", "exec"]) {
    const r = await tryRPC(fn, { sql: FULL_SQL })
    if (r.ok) {
      console.log(`✅ Migration thành công qua RPC ${fn}!`)
      return
    }
  }
  console.log("   → Không có exec function nào hoạt động")

  // 4. Final fallback: print SQL for Dashboard
  console.log("\n" + "─".repeat(60))
  console.log("⚠️  Không thể tự động chạy migration.")
  console.log("📋 Vui lòng vào Supabase Dashboard → SQL Editor và chạy SQL sau:\n")
  console.log("   URL: https://supabase.com/dashboard/project/" + PROJECT_REF + "/sql/new")
  console.log("─".repeat(60) + "\n")
  console.log(FULL_SQL)
  console.log("─".repeat(60))

  // Also save SQL to a file for convenience
  const { writeFileSync } = await import("node:fs")
  const sqlPath = path.join(__dirname, "migration-events.sql")
  writeFileSync(sqlPath, FULL_SQL, "utf-8")
  console.log(`\n💾 SQL đã được lưu vào: ${sqlPath}`)
}

main().catch(err => {
  console.error("❌ Lỗi:", err.message)
  process.exit(1)
})
