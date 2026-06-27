import { createClient } from "@/lib/supabase/server"
import { Event, EventParticipant, Employee } from "@/types"
import { notFound } from "next/navigation"
import Link from "next/link"
import {
  ChevronLeft,
  MapPin,
  Clock,
  Users,
  Pencil,
  Trash2,
  BarChart3,
} from "lucide-react"
import { cn } from "@/lib/utils"
import EventDetailClient from "./event-detail-client"

const categoryLabel: Record<string, string> = {
  conference: "Hội nghị",
  training: "Đào tạo",
  team_building: "Team Building",
  seminar: "Hội thảo",
  volunteer: "Tình nguyện",
  other: "Khác",
}

const categoryColor: Record<string, string> = {
  conference: "bg-blue-100 text-blue-700",
  training: "bg-green-100 text-green-700",
  team_building: "bg-orange-100 text-orange-700",
  seminar: "bg-purple-100 text-purple-700",
  volunteer: "bg-pink-100 text-pink-700",
  other: "bg-gray-100 text-gray-700",
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
}

function getEventStatus(event: Event): "upcoming" | "ongoing" | "past" {
  const now = new Date()
  if (now < new Date(event.start_at)) return "upcoming"
  if (now > new Date(event.end_at)) return "past"
  return "ongoing"
}

export type ParticipantWithEmployee = EventParticipant & {
  employees: Pick<Employee, "id" | "full_name" | "employee_code"> & { departments?: { name: string } | null }
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  const [eventResult, empResult] = await Promise.all([
    supabase.from("events").select("*").eq("id", id).single(),
    supabase
      .from("employees")
      .select("id, role")
      .eq("user_id", user?.id ?? "")
      .maybeSingle(),
  ])

  if (!eventResult.data) notFound()

  const event = eventResult.data as Event
  const currentEmp = empResult.data as Pick<Employee, "id" | "role"> | null
  const isAdmin = currentEmp?.role === "admin" || currentEmp?.role === "manager"
  const status = getEventStatus(event)

  // Fetch participants with employee info
  const { data: participantsRaw } = await supabase
    .from("event_participants")
    .select("*, employees(id, full_name, employee_code, departments(name))")
    .eq("event_id", id)
    .order("created_at")

  const participants = (participantsRaw ?? []) as ParticipantWithEmployee[]

  // Find current user's participant record
  const myParticipant = currentEmp
    ? participants.find(p => p.employee_id === currentEmp.id) ?? null
    : null

  const stats = {
    total: participants.length,
    present: participants.filter(p => p.attendance_status === "present").length,
    late: participants.filter(p => p.attendance_status === "late").length,
    absent: participants.filter(p => p.attendance_status === "absent").length,
    excused: participants.filter(p => p.attendance_status === "excused").length,
    early_leave: participants.filter(p => p.attendance_status === "early_leave").length,
    rsvp_confirmed: participants.filter(p => p.rsvp_status === "confirmed").length,
    rsvp_declined: participants.filter(p => p.rsvp_status === "declined").length,
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link href="/events" className="text-slate-400 hover:text-slate-600 mt-1">
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full", categoryColor[event.category])}>
                {categoryLabel[event.category]}
              </span>
              {event.is_mandatory && (
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200">
                  Bắt buộc
                </span>
              )}
              <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full border",
                status === "ongoing" ? "bg-green-50 text-green-600 border-green-200" :
                status === "upcoming" ? "bg-blue-50 text-blue-600 border-blue-200" :
                "bg-gray-50 text-gray-500 border-gray-200"
              )}>
                {status === "ongoing" ? "Đang diễn ra" : status === "upcoming" ? "Sắp diễn ra" : "Đã kết thúc"}
              </span>
            </div>
            <h1 className="text-xl font-bold text-slate-800">{event.title}</h1>
            {event.description && (
              <p className="text-sm text-slate-500 mt-1">{event.description}</p>
            )}
          </div>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/events/${id}/report`}
              className="flex items-center gap-1.5 text-sm font-medium text-slate-600 bg-white border border-slate-200 hover:border-slate-300 px-3 py-1.5 rounded-lg transition-colors"
            >
              <BarChart3 className="w-4 h-4" />
              Báo cáo
            </Link>
            <Link
              href={`/events/${id}/edit`}
              className="flex items-center gap-1.5 text-sm font-medium text-slate-600 bg-white border border-slate-200 hover:border-slate-300 px-3 py-1.5 rounded-lg transition-colors"
            >
              <Pencil className="w-4 h-4" />
              Sửa
            </Link>
          </div>
        )}
      </div>

      {/* Event info */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-2 gap-4 text-sm">
        <div className="flex items-start gap-2 text-slate-600">
          <Clock className="w-4 h-4 mt-0.5 shrink-0 text-blue-500" />
          <div>
            <p className="text-xs text-slate-400 font-medium mb-0.5">Thời gian bắt đầu</p>
            <p>{formatDateTime(event.start_at)}</p>
          </div>
        </div>
        <div className="flex items-start gap-2 text-slate-600">
          <Clock className="w-4 h-4 mt-0.5 shrink-0 text-red-400" />
          <div>
            <p className="text-xs text-slate-400 font-medium mb-0.5">Thời gian kết thúc</p>
            <p>{formatDateTime(event.end_at)}</p>
          </div>
        </div>
        {event.location && (
          <div className="flex items-start gap-2 text-slate-600">
            <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-orange-400" />
            <div>
              <p className="text-xs text-slate-400 font-medium mb-0.5">Địa điểm</p>
              <p>{event.location}</p>
            </div>
          </div>
        )}
        <div className="flex items-start gap-2 text-slate-600">
          <Users className="w-4 h-4 mt-0.5 shrink-0 text-purple-400" />
          <div>
            <p className="text-xs text-slate-400 font-medium mb-0.5">Tham dự</p>
            <p>{stats.total} người được mời · {stats.rsvp_confirmed} xác nhận</p>
          </div>
        </div>
      </div>

      {/* Stats summary */}
      {(status === "ongoing" || status === "past") && participants.length > 0 && (
        <div className="grid grid-cols-5 gap-3">
          {[
            { label: "Có mặt", value: stats.present, color: "text-green-600 bg-green-50 border-green-200" },
            { label: "Đến trễ", value: stats.late, color: "text-yellow-600 bg-yellow-50 border-yellow-200" },
            { label: "Về sớm", value: stats.early_leave, color: "text-orange-600 bg-orange-50 border-orange-200" },
            { label: "Có lý do", value: stats.excused, color: "text-blue-600 bg-blue-50 border-blue-200" },
            { label: "Vắng", value: stats.absent, color: "text-red-600 bg-red-50 border-red-200" },
          ].map(s => (
            <div key={s.label} className={cn("rounded-xl border p-3 text-center", s.color)}>
              <p className="text-2xl font-bold">{s.value}</p>
              <p className="text-xs font-medium mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Interactive client section */}
      <EventDetailClient
        event={event}
        participants={participants}
        myParticipant={myParticipant}
        isAdmin={isAdmin}
        eventStatus={status}
      />
    </div>
  )
}
