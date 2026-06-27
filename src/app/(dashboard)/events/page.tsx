import { createClient } from "@/lib/supabase/server"
import { Event, Employee } from "@/types"
import Link from "next/link"
import {
  Calendar,
  MapPin,
  Users,
  Plus,
  Clock,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
} from "lucide-react"
import { cn } from "@/lib/utils"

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
  const start = new Date(event.start_at)
  const end = new Date(event.end_at)
  if (now < start) return "upcoming"
  if (now > end) return "past"
  return "ongoing"
}

const statusConfig = {
  upcoming: { label: "Sắp diễn ra", className: "bg-blue-50 text-blue-600 border-blue-200" },
  ongoing: { label: "Đang diễn ra", className: "bg-green-50 text-green-600 border-green-200" },
  past: { label: "Đã kết thúc", className: "bg-gray-50 text-gray-500 border-gray-200" },
}

export default async function EventsPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  const [eventsResult, empResult] = await Promise.all([
    supabase
      .from("events")
      .select("*")
      .order("start_at", { ascending: false }),
    supabase
      .from("employees")
      .select("id, role")
      .eq("user_id", user?.id ?? "")
      .maybeSingle(),
  ])

  const events = (eventsResult.data ?? []) as Event[]
  const currentEmp = empResult.data as Pick<Employee, "id" | "role"> | null
  const isAdmin = currentEmp?.role === "admin" || currentEmp?.role === "manager"

  // Get participant counts for all events
  const eventIds = events.map(e => e.id)
  const participantCounts: Record<string, number> = {}
  const myRsvp: Record<string, string> = {}

  if (eventIds.length > 0) {
    const { data: counts } = await supabase
      .from("event_participants")
      .select("event_id")
      .in("event_id", eventIds)

    for (const row of (counts ?? [])) {
      participantCounts[row.event_id] = (participantCounts[row.event_id] ?? 0) + 1
    }

    if (currentEmp) {
      const { data: myParts } = await supabase
        .from("event_participants")
        .select("event_id, rsvp_status")
        .in("event_id", eventIds)
        .eq("employee_id", currentEmp.id)

      for (const row of (myParts ?? [])) {
        myRsvp[row.event_id] = row.rsvp_status
      }
    }
  }

  const grouped = {
    ongoing: events.filter(e => getEventStatus(e) === "ongoing"),
    upcoming: events.filter(e => getEventStatus(e) === "upcoming"),
    past: events.filter(e => getEventStatus(e) === "past"),
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Sự kiện</h1>
          <p className="text-sm text-slate-500 mt-0.5">Quản lý và điểm danh sự kiện</p>
        </div>
        {isAdmin && (
          <Link
            href="/events/new"
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            Tạo sự kiện
          </Link>
        )}
      </div>

      {events.length === 0 && (
        <div className="text-center py-20 text-slate-400">
          <Calendar className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Chưa có sự kiện nào</p>
          {isAdmin && (
            <Link href="/events/new" className="mt-3 inline-block text-blue-600 text-sm hover:underline">
              Tạo sự kiện đầu tiên
            </Link>
          )}
        </div>
      )}

      {(["ongoing", "upcoming", "past"] as const).map(section => {
        const list = grouped[section]
        if (list.length === 0) return null
        return (
          <section key={section}>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              {statusConfig[section].label} ({list.length})
            </h2>
            <div className="space-y-3">
              {list.map(event => {
                const status = getEventStatus(event)
                const count = participantCounts[event.id] ?? 0
                const rsvp = myRsvp[event.id]
                return (
                  <Link
                    key={event.id}
                    href={`/events/${event.id}`}
                    className="block bg-white rounded-xl border border-slate-200 hover:border-blue-300 hover:shadow-sm transition-all p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                          <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full", categoryColor[event.category])}>
                            {categoryLabel[event.category]}
                          </span>
                          <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full border", statusConfig[status].className)}>
                            {statusConfig[status].label}
                          </span>
                          {event.is_mandatory && (
                            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200">
                              Bắt buộc
                            </span>
                          )}
                        </div>
                        <h3 className="font-semibold text-slate-800 truncate">{event.title}</h3>
                        {event.description && (
                          <p className="text-sm text-slate-500 mt-0.5 line-clamp-1">{event.description}</p>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-xs text-slate-500 flex-wrap">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {formatDateTime(event.start_at)}
                          </span>
                          {event.location && (
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" />
                              {event.location}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Users className="w-3.5 h-3.5" />
                            {count} người tham dự
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {rsvp === "confirmed" && (
                          <span className="flex items-center gap-1 text-xs text-green-600">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Đã xác nhận
                          </span>
                        )}
                        {rsvp === "declined" && (
                          <span className="flex items-center gap-1 text-xs text-red-500">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Từ chối
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
