-- Drop all existing policies
DO $drop$ DECLARE r RECORD;
BEGIN
  FOR r IN SELECT schemaname, tablename, policyname FROM pg_policies WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
  END LOOP;
END $drop$;

-- DEPARTMENTS
CREATE POLICY "dept_select" ON departments FOR SELECT TO authenticated USING (true);
CREATE POLICY "dept_insert" ON departments FOR INSERT TO authenticated WITH CHECK ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');
CREATE POLICY "dept_update" ON departments FOR UPDATE TO authenticated USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');
CREATE POLICY "dept_delete" ON departments FOR DELETE TO authenticated USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');

-- SHIFTS
CREATE POLICY "shift_select" ON shifts FOR SELECT TO authenticated USING (true);
CREATE POLICY "shift_insert" ON shifts FOR INSERT TO authenticated WITH CHECK ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');
CREATE POLICY "shift_update" ON shifts FOR UPDATE TO authenticated USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');
CREATE POLICY "shift_delete" ON shifts FOR DELETE TO authenticated USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');

-- EMPLOYEES
CREATE POLICY "emp_select" ON employees FOR SELECT TO authenticated USING (user_id = auth.uid() OR (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'manager'));
CREATE POLICY "emp_insert" ON employees FOR INSERT TO authenticated WITH CHECK ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');
CREATE POLICY "emp_update" ON employees FOR UPDATE TO authenticated USING (user_id = auth.uid() OR (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'manager'));
CREATE POLICY "emp_delete" ON employees FOR DELETE TO authenticated USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');

-- ATTENDANCE RECORDS
CREATE POLICY "att_select" ON attendance_records FOR SELECT TO authenticated USING (true);
CREATE POLICY "att_insert" ON attendance_records FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "att_update" ON attendance_records FOR UPDATE TO authenticated USING (true);
CREATE POLICY "att_delete" ON attendance_records FOR DELETE TO authenticated USING ((auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'manager'));

-- LEAVE REQUESTS
CREATE POLICY "leave_select" ON leave_requests FOR SELECT TO authenticated USING (true);
CREATE POLICY "leave_insert" ON leave_requests FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "leave_update" ON leave_requests FOR UPDATE TO authenticated USING ((auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'manager'));
CREATE POLICY "leave_delete" ON leave_requests FOR DELETE TO authenticated USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');

-- EVENTS
CREATE POLICY "event_select" ON events FOR SELECT TO authenticated USING (true);
CREATE POLICY "event_insert" ON events FOR INSERT TO authenticated WITH CHECK ((auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'manager'));
CREATE POLICY "event_update" ON events FOR UPDATE TO authenticated USING ((auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'manager'));
CREATE POLICY "event_delete" ON events FOR DELETE TO authenticated USING ((auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'manager'));

-- EVENT PARTICIPANTS
CREATE POLICY "ep_select" ON event_participants FOR SELECT TO authenticated USING (true);
CREATE POLICY "ep_insert" ON event_participants FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "ep_update" ON event_participants FOR UPDATE TO authenticated USING ((auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'manager'));
CREATE POLICY "ep_delete" ON event_participants FOR DELETE TO authenticated USING ((auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'manager'));
