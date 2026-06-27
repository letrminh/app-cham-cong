"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function checkIn(): Promise<{ error?: string }> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Chưa đăng nhập" }

  const { data: employee } = await supabase
    .from("employees")
    .select("id, shift_id")
    .eq("user_id", user.id)
    .single()

  if (!employee) return { error: "Không tìm thấy nhân viên" }

  const today = new Date().toISOString().slice(0, 10)

  const { data: existing } = await supabase
    .from("attendance_records")
    .select("id")
    .eq("employee_id", employee.id)
    .eq("date", today)
    .maybeSingle()

  if (existing) return { error: "Đã chấm vào hôm nay" }

  const now = new Date()
  let status: "present" | "late" = "present"

  if (employee.shift_id) {
    const { data: shift } = await supabase
      .from("shifts")
      .select("check_in_time, late_threshold_minutes")
      .eq("id", employee.shift_id)
      .single()

    if (shift) {
      const [h, m] = shift.check_in_time.split(":").map(Number)
      const shiftStart = new Date(now)
      shiftStart.setHours(h, m + shift.late_threshold_minutes, 0, 0)
      if (now > shiftStart) status = "late"
    }
  }

  const { error } = await supabase.from("attendance_records").insert({
    employee_id: employee.id,
    date: today,
    check_in_at: now.toISOString(),
    status,
  })

  if (error) return { error: error.message }

  revalidatePath("/attendance")
  return {}
}

export async function checkOut(): Promise<{ error?: string }> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Chưa đăng nhập" }

  const { data: employee } = await supabase
    .from("employees")
    .select("id")
    .eq("user_id", user.id)
    .single()

  if (!employee) return { error: "Không tìm thấy nhân viên" }

  const today = new Date().toISOString().slice(0, 10)

  const { data: record } = await supabase
    .from("attendance_records")
    .select("id, check_in_at, status")
    .eq("employee_id", employee.id)
    .eq("date", today)
    .maybeSingle()

  if (!record) return { error: "Chưa chấm vào hôm nay" }
  if (record.check_in_at === null) return { error: "Chưa có giờ vào" }

  const now = new Date()
  const checkInTime = new Date(record.check_in_at)
  const workedMs = now.getTime() - checkInTime.getTime()
  const workedHours = workedMs / (1000 * 60 * 60)

  let status = record.status as string
  if (workedHours < 4) {
    status = "half_day"
  }

  const { error } = await supabase
    .from("attendance_records")
    .update({ check_out_at: now.toISOString(), status })
    .eq("id", record.id)

  if (error) return { error: error.message }

  revalidatePath("/attendance")
  return {}
}
