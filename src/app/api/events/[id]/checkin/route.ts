import { createClient } from "@/lib/supabase/server"
import { NextRequest } from "next/server"
import { redirect } from "next/navigation"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const token = request.nextUrl.searchParams.get("token")
  const lat = request.nextUrl.searchParams.get("lat")
  const lng = request.nextUrl.searchParams.get("lng")

  if (!token) {
    redirect(`/events/${id}?checkin=invalid`)
  }

  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect(`/login?redirect=/api/events/${id}/checkin?token=${token}`)
  }

  // Verify event + token
  const { data: event } = await supabase
    .from("events")
    .select("id, qr_token, start_at, end_at")
    .eq("id", id)
    .single()

  if (!event || event.qr_token !== token) {
    redirect(`/events/${id}?checkin=invalid`)
  }

  const now = new Date()
  if (now > new Date(event.end_at)) {
    redirect(`/events/${id}?checkin=ended`)
  }

  const { data: emp } = await supabase
    .from("employees")
    .select("id")
    .eq("user_id", user.id)
    .single()

  if (!emp) {
    redirect(`/events/${id}?checkin=error`)
  }

  const { data: participant } = await supabase
    .from("event_participants")
    .select("id, check_in_at")
    .eq("event_id", id)
    .eq("employee_id", emp.id)
    .maybeSingle()

  if (!participant) {
    redirect(`/events/${id}?checkin=not_invited`)
  }

  if (participant.check_in_at) {
    redirect(`/events/${id}?checkin=already`)
  }

  const lateThreshold = new Date(new Date(event.start_at).getTime() + 15 * 60 * 1000)
  const status = now > lateThreshold ? "late" : "present"

  await supabase
    .from("event_participants")
    .update({
      check_in_at: now.toISOString(),
      attendance_status: status,
      location_lat: lat ? parseFloat(lat) : null,
      location_lng: lng ? parseFloat(lng) : null,
    })
    .eq("id", participant.id)

  redirect(`/events/${id}?checkin=success&status=${status}`)
}
