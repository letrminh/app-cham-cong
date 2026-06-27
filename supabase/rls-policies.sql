-- Departments: tất cả authenticated users xem được, admin CRUD
CREATE POLICY "departments_select_all" ON departments FOR SELECT TO authenticated USING (true);
CREATE POLICY "departments_insert_admin" ON departments FOR INSERT TO authenticated WITH CHECK (
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
  OR EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role = 'admin')
);
CREATE POLICY "departments_update_admin" ON departments FOR UPDATE TO authenticated USING (
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
  OR EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role = 'admin')
);
CREATE POLICY "departments_delete_admin" ON departments FOR DELETE TO authenticated USING (
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
  OR EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role = 'admin')
);

-- Shifts: tất cả authenticated xem, admin CRUD
CREATE POLICY "shifts_select_all" ON shifts FOR SELECT TO authenticated USING (true);
CREATE POLICY "shifts_insert_admin" ON shifts FOR INSERT TO authenticated WITH CHECK (
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
  OR EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role = 'admin')
);
CREATE POLICY "shifts_update_admin" ON shifts FOR UPDATE TO authenticated USING (
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
  OR EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role = 'admin')
);
CREATE POLICY "shifts_delete_admin" ON shifts FOR DELETE TO authenticated USING (
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
  OR EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role = 'admin')
);

-- Employees: admin/manager xem tất cả, nhân viên xem chính mình
CREATE POLICY "employees_insert_admin" ON employees FOR INSERT TO authenticated WITH CHECK (
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
  OR EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role = 'admin')
);
CREATE POLICY "employees_update_admin" ON employees FOR UPDATE TO authenticated USING (
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
  OR EXISTS (SELECT 1 FROM employees e WHERE e.user_id = auth.uid() AND e.role IN ('admin','manager'))
);
CREATE POLICY "employees_delete_admin" ON employees FOR DELETE TO authenticated USING (
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
  OR EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role = 'admin')
);

-- Attendance: nhân viên tự insert/update chính mình, manager/admin toàn quyền
CREATE POLICY "attendance_insert" ON attendance_records FOR INSERT TO authenticated WITH CHECK (
  employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
);
CREATE POLICY "attendance_update" ON attendance_records FOR UPDATE TO authenticated USING (
  employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
);

-- Leave requests
CREATE POLICY "leave_insert" ON leave_requests FOR INSERT TO authenticated WITH CHECK (
  employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
);
CREATE POLICY "leave_update" ON leave_requests FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
);

-- Events
CREATE POLICY "events_select_all" ON events FOR SELECT TO authenticated USING (true);
CREATE POLICY "events_insert" ON events FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
);
CREATE POLICY "events_update" ON events FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
);
CREATE POLICY "events_delete" ON events FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
);

-- Event participants
CREATE POLICY "event_participants_select" ON event_participants FOR SELECT TO authenticated USING (true);
CREATE POLICY "event_participants_insert" ON event_participants FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
  OR employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
);
CREATE POLICY "event_participants_update" ON event_participants FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM employees WHERE user_id = auth.uid() AND role IN ('admin','manager'))
);
