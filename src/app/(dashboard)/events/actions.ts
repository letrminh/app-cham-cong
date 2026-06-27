"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

function generateQrToken(): string {
  return crypto.randomUUID().replace(/-/g, "").substring(0, 20).toUpperCase()
}

async function getCurrentEmployee(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data: emp } = await supabase
    .from("employees")
    .select("id, role")
    .eq("user_id", user.id)
    .single()
  return emp
}

export async function createEvent(formData: FormData) {
  const supabase = await createClient()
  const emp = await getCurrentEmployee(supabase)
  if (!emp) return { error: "Chưa đăng nhập" }

  const title = (formData.get("title") as string)?.trim()
  const description = (formData.get("description") as string)?.trim() || null
  const category = formData.get("category") as string
  const location = (formData.get("location") as string)?.trim() || null
  const start_at = formData.get("start_at") as string
  const end_at = formData.get("end_at") as string
  const is_mandatory = formData.get("is_mandatory") === "on"
  const scope = formData.get("scope") as string
  const target_ids = formData.getAll("target_ids") as string[]

  if (!title || !category || !start_at || !end_at)
    return { error: "Vui lòng nhập đầy đủ thông tin bắt buộc" }

  if (new Date(end_at) <= new Date(start_at))
    return { error: "Thời gian kết thúc phải sau thời gian bắt đầu" }

  const { data: event, error: eventError } = await supabase
    .from("events")
    .insert({
      title,
      description,
      category,
      location,
      start_at: new Date(start_at).toISOString(),
      end_at: new Date(end_at).toISOString(),
      is_mandatory,
      qr_token: generateQrToken(),
      created_by: emp.id,
    })
    .select("id")
    .single()

  if (eventError || !event) return { error: eventError?.message ?? "Lỗi tạo sự kiện" }

  // Resolve participant employee IDs by scope
  let employeeIds: string[] = []

  if (scope === "company") {
    const { data: emps } = await supabase
      .from("employees")
      .select("id")
      .eq("is_active", true)
    employeeIds = (emps ?? []).map((e: { id: string }) => e.id)
  } else if (scope === "department" && target_ids.length > 0) {
    const { data: emps } = await supabase
      .from("employees")
      .select("id")
      .in("department_id", target_ids)
      .eq("is_active", true)
    employeeIds = (emps ?? []).map((e: { id: string }) => e.id)
  } else if (scope === "individual" && target_ids.length > 0) {
    employeeIds = target_ids
  }

  if (employeeIds.length > 0) {
    await supabase.from("event_participants").insert(
      employeeIds.map(employee_id => ({
        event_id: event.id,
        employee_id,
        rsvp_status: "pending",
        attendance_status: null,
      }))
    )
  }

  revalidatePath("/events")
  redirect(`/events/${event.id}`)
}

export async function updateEvent(id: string, formData: FormData) {
  const supabase = await createClient()
  const emp = await getCurrentEmployee(supabase)
  if (!emp) return { error: "Chưa đăng nhập" }

  const title = (formData.get("title") as string)?.trim()
  const description = (formData.get("description") as string)?.trim() || null
  const category = formData.get("category") as string
  const location = (formData.get("location") as string)?.trim() || null
  const start_at = formData.get("start_at") as string
  const end_at = formData.get("end_at") as string
  const is_mandatory = formData.get("is_mandatory") === "on"

  if (!title || !category || !start_at || !end_at)
    return { error: "Vui lòng nhập đầy đủ thông tin bắt buộc" }

  const { error } = await supabase
    .from("events")
    .update({
      title,
      description,
      category,
      location,
      start_at: new Date(start_at).toISOString(),
      end_at: new Date(end_at).toISOString(),
      is_mandatory,
    })
    .eq("id", id)

  if (error) return { error: error.message }

  revalidatePath("/events")
  revalidatePath(`/events/${id}`)
  redirect(`/events/${id}`)
}

export async function deleteEvent(id: string) {
  const supabase = await createClient()
  await supabase.from("event_participants").delete().eq("event_id", id)
  const { error } = await supabase.from("events").delete().eq("id", id)
  if (error) return { error: error.message }
  revalidatePath("/events")
  redirect("/events")
}

export async function regenerateQrToken(eventId: string) {
  const supabase = await createClient()
  const { error } = await supabase
    .from("events")
    .update({ qr_token: generateQrToken() })
    .eq("id", eventId)
  if (error) return { error: error.message }
  revalidatePath(`/events/${eventId}`)
  return { success: true }
}

export async function updateRSVP(eventId: string, status: "confirmed" | "declined") {
  const supabase = await createClient()
  const emp = await getCurrentEmployee(supabase)
  if (!emp) return { error: "Chưa đăng nhập" }

  const { error } = await supabase
    .from("event_participants")
    .update({ rsvp_status: status })
    .eq("event_id", eventId)
    .eq("employee_id", emp.id)

  if (error) return { error: error.message }

  revalidatePath(`/events/${eventId}`)
  return { success: true }
}

export async function selfCheckIn(eventId: string, lat: number | null, lng: number | null) {
  const supabase = await createClient()
  const emp = await getCurrentEmployee(supabase)
  if (!emp) return { error: "Chưa đăng nhập" }

  const { data: event } = await supabase
    .from("events")
    .select("start_at, end_at")
    .eq("id", eventId)
    .single()

  if (!event) return { error: "Sự kiện không tồn tại" }

  const now = new Date()
  if (now > new Date(event.end_at)) return { error: "Sự kiện đã kết thúc" }

  const { data: participant } = await supabase
    .from("event_participants")
    .select("id, check_in_at")
    .eq("event_id", eventId)
    .eq("employee_id", emp.id)
    .maybeSingle()

  if (!participant) return { error: "Bạn không có trong danh sách tham dự" }
  if (participant.check_in_at) return { error: "Bạn đã điểm danh rồi" }

  const lateThreshold = new Date(new Date(event.start_at).getTime() + 15 * 60 * 1000)
  const status = now > lateThreshold ? "late" : "present"

  const { error } = await supabase
    .from("event_participants")
    .update({
      check_in_at: now.toISOString(),
      attendance_status: status,
      location_lat: lat,
      location_lng: lng,
    })
    .eq("id", participant.id)

  if (error) return { error: error.message }

  revalidatePath(`/events/${eventId}`)
  return { success: true, status }
}

export async function manualCheckIn(
  participantId: string,
  eventId: string,
  status: string,
  note: string,
) {
  const supabase = await createClient()
  const now = new Date()

  const { error } = await supabase
    .from("event_participants")
    .update({
      attendance_status: status,
      check_in_at: status !== "absent" ? now.toISOString() : null,
      note: note || null,
    })
    .eq("id", participantId)

  if (error) return { error: error.message }

  revalidatePath(`/events/${eventId}`)
  return { success: true }
}

export async function addParticipants(eventId: string, scope: string, ids: string[]) {
  const supabase = await createClient()

  let employeeIds: string[] = []

  if (scope === "company") {
    const { data: emps } = await supabase
      .from("employees")
      .select("id")
      .eq("is_active", true)
    employeeIds = (emps ?? []).map((e: { id: string }) => e.id)
  } else if (scope === "department" && ids.length > 0) {
    const { data: emps } = await supabase
      .from("employees")
      .select("id")
      .in("department_id", ids)
      .eq("is_active", true)
    employeeIds = (emps ?? []).map((e: { id: string }) => e.id)
  } else {
    employeeIds = ids
  }

  // Exclude already-added participants
  const { data: existing } = await supabase
    .from("event_participants")
    .select("employee_id")
    .eq("event_id", eventId)

  const existingIds = new Set((existing ?? []).map((p: { employee_id: string }) => p.employee_id))
  const newIds = employeeIds.filter(id => !existingIds.has(id))

  if (newIds.length === 0) return { error: "Tất cả nhân viên đã có trong danh sách" }

  const { error } = await supabase.from("event_participants").insert(
    newIds.map(employee_id => ({
      event_id: eventId,
      employee_id,
      rsvp_status: "pending",
      attendance_status: null,
    }))
  )

  if (error) return { error: error.message }

  revalidatePath(`/events/${eventId}`)
  return { success: true, added: newIds.length }
}
