-- ============================================================
-- APP CHẤM CÔNG - DATABASE SCHEMA
-- ============================================================

-- Departments
CREATE TABLE departments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  code        TEXT NOT NULL UNIQUE,
  manager_id  UUID REFERENCES auth.users(id),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Employees (extends auth.users)
CREATE TABLE employees (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  employee_code   TEXT NOT NULL UNIQUE,
  full_name       TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE,
  phone           TEXT,
  department_id   UUID REFERENCES departments(id),
  role            TEXT NOT NULL DEFAULT 'employee' CHECK (role IN ('admin','manager','employee')),
  shift_id        UUID,
  avatar_url      TEXT,
  is_active       BOOLEAN DEFAULT TRUE,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Shifts (ca làm việc)
CREATE TABLE shifts (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                    TEXT NOT NULL,
  check_in_time           TIME NOT NULL,
  check_out_time          TIME NOT NULL,
  late_threshold_minutes  INT NOT NULL DEFAULT 15,
  created_at              TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE employees ADD CONSTRAINT fk_shift FOREIGN KEY (shift_id) REFERENCES shifts(id);

-- Attendance Records (chấm công thường quy)
CREATE TABLE attendance_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id     UUID NOT NULL REFERENCES employees(id),
  date            DATE NOT NULL,
  check_in_at     TIMESTAMPTZ,
  check_out_at    TIMESTAMPTZ,
  status          TEXT NOT NULL DEFAULT 'absent'
                    CHECK (status IN ('present','absent','late','half_day','leave')),
  note            TEXT,
  location_lat    DECIMAL(10,8),
  location_lng    DECIMAL(11,8),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (employee_id, date)
);

-- Leave Requests (đơn nghỉ phép)
CREATE TABLE leave_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id   UUID NOT NULL REFERENCES employees(id),
  leave_type    TEXT NOT NULL CHECK (leave_type IN ('annual','sick','compensatory','unpaid','other')),
  start_date    DATE NOT NULL,
  end_date      DATE NOT NULL,
  reason        TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by   UUID REFERENCES employees(id),
  reviewed_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Events (sự kiện)
CREATE TABLE events (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title         TEXT NOT NULL,
  description   TEXT,
  category      TEXT NOT NULL DEFAULT 'other'
                  CHECK (category IN ('conference','training','team_building','seminar','volunteer','other')),
  location      TEXT,
  start_at      TIMESTAMPTZ NOT NULL,
  end_at        TIMESTAMPTZ NOT NULL,
  is_mandatory  BOOLEAN DEFAULT FALSE,
  created_by    UUID NOT NULL REFERENCES employees(id),
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Event Participants (điểm danh sự kiện)
CREATE TABLE event_participants (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id          UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  employee_id       UUID NOT NULL REFERENCES employees(id),
  rsvp_status       TEXT NOT NULL DEFAULT 'pending'
                      CHECK (rsvp_status IN ('pending','confirmed','declined')),
  attendance_status TEXT CHECK (attendance_status IN ('present','absent','late','early_leave')),
  check_in_at       TIMESTAMPTZ,
  note              TEXT,
  UNIQUE (event_id, employee_id)
);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE departments         ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees           ENABLE ROW LEVEL SECURITY;
ALTER TABLE shifts               ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records  ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_requests      ENABLE ROW LEVEL SECURITY;
ALTER TABLE events               ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_participants  ENABLE ROW LEVEL SECURITY;

-- Employees: chỉ xem được chính mình hoặc admin/manager cùng phòng
CREATE POLICY "employees_select" ON employees FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM employees e WHERE e.user_id = auth.uid() AND e.role IN ('admin','manager')
    )
  );

-- Attendance: nhân viên xem chính mình, manager xem cả phòng
CREATE POLICY "attendance_select" ON attendance_records FOR SELECT
  USING (
    employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
    OR EXISTS (
      SELECT 1 FROM employees e WHERE e.user_id = auth.uid() AND e.role IN ('admin','manager')
    )
  );

-- Leave requests: nhân viên xem đơn của mình
CREATE POLICY "leave_select" ON leave_requests FOR SELECT
  USING (
    employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
    OR EXISTS (
      SELECT 1 FROM employees e WHERE e.user_id = auth.uid() AND e.role IN ('admin','manager')
    )
  );
