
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
