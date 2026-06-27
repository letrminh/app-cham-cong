import { createClient } from "@/lib/supabase/server"
import { Users, UserCheck, Clock, FileText } from "lucide-react"
import { AttendanceRecord, Employee } from "@/types"

export default async function DashboardPage() {
  const supabase = await createClient()
  const today = new Date().toISOString().split("T")[0]

  const [
    { count: totalEmployees },
    { data: todayAttendance },
    { count: pendingLeaves },
    { data: recentAttendance },
  ] = await Promise.all([
    supabase.from("employees").select("*", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("attendance_records").select("status").eq("date", today),
    supabase.from("leave_requests").select("*", { count: "exact", head: true }).eq("status", "pending"),
    supabase
      .from("attendance_records")
      .select("*, employees(full_name, employee_code)")
      .order("created_at", { ascending: false })
      .limit(10),
  ])

  const presentCount = todayAttendance?.filter((r) => r.status === "present").length ?? 0
  const lateCount = todayAttendance?.filter((r) => r.status === "late").length ?? 0

  const stats = [
    {
      label: "Tổng nhân sự",
      value: totalEmployees ?? 0,
      icon: Users,
      color: "bg-blue-50 text-blue-600",
      border: "border-blue-100",
    },
    {
      label: "Có mặt hôm nay",
      value: presentCount,
      icon: UserCheck,
      color: "bg-green-50 text-green-600",
      border: "border-green-100",
    },
    {
      label: "Đi muộn hôm nay",
      value: lateCount,
      icon: Clock,
      color: "bg-amber-50 text-amber-600",
      border: "border-amber-100",
    },
    {
      label: "Đơn chờ duyệt",
      value: pendingLeaves ?? 0,
      icon: FileText,
      color: "bg-orange-50 text-orange-600",
      border: "border-orange-100",
    },
  ]

  const statusBadge: Record<string, string> = {
    present: "bg-green-100 text-green-700",
    late: "bg-yellow-100 text-yellow-700",
    absent: "bg-red-100 text-red-700",
    half_day: "bg-blue-100 text-blue-700",
    leave: "bg-purple-100 text-purple-700",
  }

  const statusLabel: Record<string, string> = {
    present: "Có mặt",
    late: "Đi muộn",
    absent: "Vắng",
    half_day: "Nửa ngày",
    leave: "Nghỉ phép",
  }

  function formatTime(iso: string | null) {
    if (!iso) return "—"
    return new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
  }

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString("vi-VN")
  }

  return (
    <div className="p-6 space-y-8">
      <h1 className="text-2xl font-semibold text-gray-900">Tổng quan</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <div
              key={stat.label}
              className={`rounded-xl border ${stat.border} bg-white p-5 flex items-center gap-4 shadow-sm`}
            >
              <div className={`rounded-lg p-3 ${stat.color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm text-gray-500">{stat.label}</p>
                <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
              </div>
            </div>
          )
        })}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800">Chấm công gần đây</h2>
        </div>
        {recentAttendance && recentAttendance.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-gray-500 text-left">
                  <th className="px-6 py-3 font-medium">Nhân viên</th>
                  <th className="px-6 py-3 font-medium">Ngày</th>
                  <th className="px-6 py-3 font-medium">Giờ vào</th>
                  <th className="px-6 py-3 font-medium">Giờ ra</th>
                  <th className="px-6 py-3 font-medium">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentAttendance.map((record: any) => (
                  <tr key={record.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">
                        {record.employees?.full_name ?? "—"}
                      </div>
                      <div className="text-xs text-gray-400">
                        {record.employees?.employee_code ?? ""}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-600">{formatDate(record.date)}</td>
                    <td className="px-6 py-4 text-gray-600">{formatTime(record.check_in_at)}</td>
                    <td className="px-6 py-4 text-gray-600">{formatTime(record.check_out_at)}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          statusBadge[record.status] ?? "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {statusLabel[record.status] ?? record.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-6 py-12 text-center text-gray-400">
            Chưa có dữ liệu chấm công
          </div>
        )}
      </div>
    </div>
  )
}
