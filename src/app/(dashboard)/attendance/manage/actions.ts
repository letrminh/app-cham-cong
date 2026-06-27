"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function markCheckIn(employeeId: string): Promise<{ error?: string }> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Chưa đăng nhập" }

  // Lấy thông tin người thực hiện
  const { data: actor } = await supabase
    .from("employees")
    .select("id, role, department_id")
    .eq("user_id", user.id)
    .single()

  if (!actor) return { error: "Không tìm thấy tài khoản nhân viên" }
  if (actor.role === "employee") return { error: "Không có quyền thực hiện" }

  // Lấy thông tin nhân viên cần chấm
  const { data: target } = await supabase
    .from("employees")
    .select("id, department_id, shift_id")
    .eq("id", employeeId)
    .single()

  if (!target) return { error: "Không tìm thấy nhân viên" }

  // Manager chỉ chấm được người trong phòng ban mình
  if (actor.role === "manager" && target.department_id !== actor.department_id) {
    return { error: "Không có quyền chấm công cho nhân viên phòng ban khác" }
  }

  const today = new Date().toISOString().slice(0, 10)

  const { data: existing } = await supabase
    .from("attendance_records")
    .select("id")
    .eq("employee_id", employeeId)
    .eq("date", today)
    .maybeSingle()

  if (existing) return { error: "Nhân viên đã chấm vào hôm nay" }

  const now = new Date()
  let status: "present" | "late" = "present"

  if (target.shift_id) {
    const { data: shift } = await supabase
      .from("shifts")
      .select("check_in_time, late_threshold_minutes")
      .eq("id", target.shift_id)
      .single()

    if (shift) {
      const [h, m] = shift.check_in_time.split(":").map(Number)
      const shiftStart = new Date(now)
      shiftStart.setHours(h, m + shift.late_threshold_minutes, 0, 0)
      if (now > shiftStart) status = "late"
    }
  }

  const { error } = await supabase.from("attendance_records").insert({
    employee_id: employeeId,
    date: today,
    check_in_at: now.toISOString(),
    status,
  })

  if (error) return { error: error.message }

  revalidatePath("/attendance/manage")
  return {}
}

export async function markCheckOut(employeeId: string): Promise<{ error?: string }> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Chưa đăng nhập" }

  const { data: actor } = await supabase
    .from("employees")
    .select("id, role, department_id")
    .eq("user_id", user.id)
    .single()

  if (!actor) return { error: "Không tìm thấy tài khoản nhân viên" }
  if (actor.role === "employee") return { error: "Không có quyền thực hiện" }

  const { data: target } = await supabase
    .from("employees")
    .select("id, department_id")
    .eq("id", employeeId)
    .single()

  if (!target) return { error: "Không tìm thấy nhân viên" }

  if (actor.role === "manager" && target.department_id !== actor.department_id) {
    return { error: "Không có quyền chấm công cho nhân viên phòng ban khác" }
  }

  const today = new Date().toISOString().slice(0, 10)

  const { data: record } = await supabase
    .from("attendance_records")
    .select("id, check_in_at, status")
    .eq("employee_id", employeeId)
    .eq("date", today)
    .maybeSingle()

  if (!record) return { error: "Nhân viên chưa chấm vào hôm nay" }
  if (record.check_out_at !== undefined && (record as { check_out_at?: string | null }).check_out_at) {
    return { error: "Nhân viên đã chấm ra rồi" }
  }

  const now = new Date()
  const workedMs = now.getTime() - new Date(record.check_in_at!).getTime()
  const status = workedMs / (1000 * 60 * 60) < 4 ? "half_day" : record.status

  const { error } = await supabase
    .from("attendance_records")
    .update({ check_out_at: now.toISOString(), status })
    .eq("id", record.id)

  if (error) return { error: error.message }

  revalidatePath("/attendance/manage")
  return {}
}
