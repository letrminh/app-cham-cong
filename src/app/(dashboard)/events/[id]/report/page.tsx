import { createClient } from "@/lib/supabase/server"
import { Event } from "@/types"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ChevronLeft, Users, CheckCircle2, XCircle, Clock, BarChart3, TrendingUp } from "lucide-react"
import { cn } from "@/lib/utils"

const attendanceLabel: Record<string, string> = {
  present: "Có mặt",
  late: "Đến trễ",
  early_leave: "Về sớm",
  excused: "Có lý do",
  absent: "Vắng",
}

const attendanceColor: Record<string, string> = {
  present: "bg-green-100 text-green-700",
  late: "bg-yellow-100 text-yellow-700",
  early_leave: "bg-orange-100 text-orange-700",
  excused: "bg-blue-100 text-blue-700",
  absent: "bg-red-100 text-red-700",
}

function pct(n: number, total: number) {
  if (total === 0) return 0
  return Math.round((n / total) * 100)
}

export default async function EventReportPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const eventResult = await supabase.from("events").select("*").eq("id", id).single()
  if (!eventResult.data) notFound()

  const event = eventResult.data as Event

  const { data: participantsRaw } = await supabase
    .from("event_participants")
    .select("*, employees(id, full_name, employee_code, departments(name))")
    .eq("event_id", id)

  const participants = participantsRaw ?? []
  const total = participants.length

  // Overall stats
  const stats = {
    present: participants.filter((p: { attendance_status: string | null }) => p.attendance_status === "present").length,
    late: participants.filter((p: { attendance_status: string | null }) => p.attendance_status === "late").length,
    early_leave: participants.filter((p: { attendance_status: string | null }) => p.attendance_status === "early_leave").length,
    excused: participants.filter((p: { attendance_status: string | null }) => p.attendance_status === "excused").length,
    absent: participants.filter((p: { attendance_status: string | null }) => p.attendance_status === "absent").length,
    rsvp_confirmed: participants.filter((p: { rsvp_status: string }) => p.rsvp_status === "confirmed").length,
    rsvp_declined: participants.filter((p: { rsvp_status: string }) => p.rsvp_status === "declined").length,
    checked_in: participants.filter((p: { check_in_at: string | null }) => p.check_in_at !== null).length,
  }

  const attendanceRate = pct(stats.present + stats.late + stats.early_leave, total)

  // By department
  const deptMap: Record<string, {
    name: string
    total: number
    present: number
    late: number
    absent: number
    excused: number
  }> = {}

  for (const p of participants) {
    const deptName = (p as { employees?: { departments?: { name: string } | null } }).employees?.departments?.name ?? "Không rõ"
    if (!deptMap[deptName]) {
      deptMap[deptName] = { name: deptName, total: 0, present: 0, late: 0, absent: 0, excused: 0 }
    }
    deptMap[deptName].total++
    const s = (p as { attendance_status: string | null }).attendance_status
    if (s === "present") deptMap[deptName].present++
    else if (s === "late") deptMap[deptName].late++
    else if (s === "absent") deptMap[deptName].absent++
    else if (s === "excused") deptMap[deptName].excused++
  }

  const deptStats = Object.values(deptMap).sort((a, b) => b.total - a.total)

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href={`/events/${id}`} className="text-slate-400 hover:text-slate-600">
          <ChevronLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-500" />
            Báo cáo tham dự
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">{event.title}</p>
        </div>
      </div>

      {/* Attendance rate highlight */}
      <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-6 text-white">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-blue-200 text-sm font-medium mb-1 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />
              Tỉ lệ tham dự
            </p>
            <p className="text-5xl font-bold">{attendanceRate}%</p>
            <p className="text-blue-200 text-sm mt-2">
              {stats.present + stats.late + stats.early_leave} / {total} người
            </p>
          </div>
          <div className="text-right space-y-1 text-sm text-blue-200">
            <p>RSVP xác nhận: <span className="text-white font-semibold">{stats.rsvp_confirmed}</span></p>
            <p>RSVP từ chối: <span className="text-white font-semibold">{stats.rsvp_declined}</span></p>
            <p>Đã điểm danh: <span className="text-white font-semibold">{stats.checked_in}</span></p>
          </div>
        </div>

        {/* Bar */}
        <div className="mt-5">
          <div className="h-2.5 bg-blue-800 rounded-full overflow-hidden flex">
            <div className="h-full bg-green-400 transition-all" style={{ width: `${pct(stats.present, total)}%` }} />
            <div className="h-full bg-yellow-400 transition-all" style={{ width: `${pct(stats.late, total)}%` }} />
            <div className="h-full bg-orange-400 transition-all" style={{ width: `${pct(stats.early_leave, total)}%` }} />
            <div className="h-full bg-sky-400 transition-all" style={{ width: `${pct(stats.excused, total)}%` }} />
          </div>
          <div className="flex gap-4 mt-2 text-xs text-blue-200 flex-wrap">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-400 inline-block" />Có mặt {stats.present}</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" />Trễ {stats.late}</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-400 inline-block" />Về sớm {stats.early_leave}</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />Có lý do {stats.excused}</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-white/30 inline-block" />Vắng {stats.absent}</span>
          </div>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {[
          { label: "Tổng người mời", value: total, icon: Users, color: "text-slate-700 bg-slate-50" },
          { label: "Có mặt", value: stats.present, icon: CheckCircle2, color: "text-green-600 bg-green-50" },
          { label: "Đến trễ", value: stats.late, icon: Clock, color: "text-yellow-600 bg-yellow-50" },
          { label: "Có lý do", value: stats.excused, icon: CheckCircle2, color: "text-blue-600 bg-blue-50" },
          { label: "Vắng", value: stats.absent, icon: XCircle, color: "text-red-600 bg-red-50" },
          { label: "Về sớm", value: stats.early_leave, icon: Clock, color: "text-orange-600 bg-orange-50" },
        ].map(s => (
          <div key={s.label} className={cn("rounded-xl p-4 flex items-center gap-3", s.color.split(" ")[1])}>
            <s.icon className={cn("w-5 h-5 shrink-0", s.color.split(" ")[0])} />
            <div>
              <p className="text-2xl font-bold text-slate-800">{s.value}</p>
              <p className={cn("text-xs font-medium", s.color.split(" ")[0])}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* By department */}
      {deptStats.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-700">Theo phòng ban</h3>
          </div>
          <div className="divide-y divide-slate-50">
            {deptStats.map(dept => {
              const attended = dept.present + dept.late
              const rate = pct(attended, dept.total)
              return (
                <div key={dept.name} className="px-5 py-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-medium text-slate-700 text-sm">{dept.name}</p>
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span>{attended}/{dept.total} người</span>
                      <span className={cn("font-bold text-sm", rate >= 80 ? "text-green-600" : rate >= 50 ? "text-yellow-600" : "text-red-500")}>
                        {rate}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={cn("h-full rounded-full transition-all", rate >= 80 ? "bg-green-500" : rate >= 50 ? "bg-yellow-500" : "bg-red-500")}
                      style={{ width: `${rate}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Individual list */}
      <div className="bg-white rounded-xl border border-slate-200">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-700">Chi tiết cá nhân</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-400 uppercase tracking-wide border-b border-slate-100">
                <th className="px-5 py-3 font-medium">Nhân viên</th>
                <th className="px-5 py-3 font-medium">Phòng ban</th>
                <th className="px-5 py-3 font-medium">RSVP</th>
                <th className="px-5 py-3 font-medium">Trạng thái</th>
                <th className="px-5 py-3 font-medium">Giờ vào</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {participants
                .sort((a: { attendance_status: string | null }, b: { attendance_status: string | null }) => {
                  const order: Record<string, number> = { present: 0, late: 1, early_leave: 2, excused: 3, absent: 4 }
                  return (order[a.attendance_status ?? "absent"] ?? 5) - (order[b.attendance_status ?? "absent"] ?? 5)
                })
                .map((p: {
                  id: string
                  employees?: { full_name: string; employee_code: string; departments?: { name: string } | null } | null
                  rsvp_status: string
                  attendance_status: string | null
                  check_in_at: string | null
                }) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-600 shrink-0">
                          {p.employees?.full_name?.[0] ?? "?"}
                        </div>
                        <div>
                          <p className="font-medium text-slate-800">{p.employees?.full_name}</p>
                          <p className="text-xs text-slate-400">{p.employees?.employee_code}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-slate-500 text-xs">
                      {p.employees?.departments?.name ?? "—"}
                    </td>
                    <td className="px-5 py-3">
                      <span className={cn(
                        "text-xs font-medium px-2 py-0.5 rounded-full",
                        p.rsvp_status === "confirmed" ? "bg-green-100 text-green-700" :
                        p.rsvp_status === "declined" ? "bg-red-100 text-red-700" :
                        "bg-slate-100 text-slate-500"
                      )}>
                        {p.rsvp_status === "confirmed" ? "Đã xác nhận" : p.rsvp_status === "declined" ? "Từ chối" : "Chưa xác nhận"}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className={cn(
                        "text-xs font-medium px-2 py-0.5 rounded-full",
                        p.attendance_status ? attendanceColor[p.attendance_status] : "bg-slate-100 text-slate-400"
                      )}>
                        {p.attendance_status ? attendanceLabel[p.attendance_status] : "Chưa điểm danh"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-500 text-xs">
                      {p.check_in_at
                        ? new Date(p.check_in_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
                        : "—"}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
