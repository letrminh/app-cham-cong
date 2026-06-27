"use client"

import { useEffect, useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Employee, Department, AttendanceRecord } from "@/types"
import { LogIn, LogOut, Loader2, Users, AlertCircle, Search } from "lucide-react"
import { markCheckIn, markCheckOut } from "./actions"
import { cn } from "@/lib/utils"

const STATUS_LABEL: Record<string, string> = {
  present: "Có mặt",
  late: "Đi muộn",
  absent: "Vắng",
  half_day: "Nửa ngày",
  leave: "Nghỉ phép",
}

const STATUS_COLOR: Record<string, string> = {
  present: "bg-emerald-100 text-emerald-700",
  late: "bg-amber-100 text-amber-700",
  absent: "bg-red-100 text-red-700",
  half_day: "bg-sky-100 text-sky-700",
  leave: "bg-violet-100 text-violet-700",
}

function formatTime(iso: string | null) {
  if (!iso) return "—"
  return new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
}

interface EmpRow {
  employee: Employee
  record: AttendanceRecord | null
  loading: boolean
  error: string | null
}

export default function ManageAttendancePage() {
  const [actorRole, setActorRole] = useState<string | null>(null)
  const [department, setDepartment] = useState<Department | null>(null)
  const [rows, setRows] = useState<EmpRow[]>([])
  const [search, setSearch] = useState("")
  const [pageLoading, setPageLoading] = useState(true)

  const today = new Date().toISOString().slice(0, 10)

  const loadData = useCallback(async () => {
    setPageLoading(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setPageLoading(false); return }

    const { data: actor } = await supabase
      .from("employees")
      .select("id, role, department_id")
      .eq("user_id", user.id)
      .single()

    if (!actor) { setPageLoading(false); return }
    setActorRole(actor.role)

    // Admin thấy tất cả, manager chỉ thấy phòng mình
    let empQuery = supabase
      .from("employees")
      .select("*")
      .eq("is_active", true)
      .order("full_name")

    if (actor.role === "manager") {
      empQuery = empQuery.eq("department_id", actor.department_id)

      const { data: dept } = await supabase
        .from("departments")
        .select("*")
        .eq("id", actor.department_id)
        .single()
      setDepartment(dept ?? null)
    }

    const { data: employees } = await empQuery
    if (!employees?.length) { setRows([]); setPageLoading(false); return }

    const empIds = employees.map((e: Employee) => e.id)
    const { data: records } = await supabase
      .from("attendance_records")
      .select("*")
      .in("employee_id", empIds)
      .eq("date", today)

    const recordMap: Record<string, AttendanceRecord> = {}
    for (const r of (records ?? [])) recordMap[r.employee_id] = r

    setRows(employees.map((emp: Employee) => ({
      employee: emp,
      record: recordMap[emp.id] ?? null,
      loading: false,
      error: null,
    })))
    setPageLoading(false)
  }, [today])

  useEffect(() => { loadData() }, [loadData])

  async function handleCheckIn(empId: string) {
    setRows(prev => prev.map(r => r.employee.id === empId ? { ...r, loading: true, error: null } : r))
    const result = await markCheckIn(empId)
    if (result?.error) {
      setRows(prev => prev.map(r => r.employee.id === empId ? { ...r, loading: false, error: result.error! } : r))
    } else {
      await loadData()
    }
  }

  async function handleCheckOut(empId: string) {
    setRows(prev => prev.map(r => r.employee.id === empId ? { ...r, loading: true, error: null } : r))
    const result = await markCheckOut(empId)
    if (result?.error) {
      setRows(prev => prev.map(r => r.employee.id === empId ? { ...r, loading: false, error: result.error! } : r))
    } else {
      await loadData()
    }
  }

  const filtered = rows.filter(r =>
    !search.trim() ||
    r.employee.full_name.toLowerCase().includes(search.toLowerCase()) ||
    r.employee.employee_code.toLowerCase().includes(search.toLowerCase())
  )

  const summary = {
    present: rows.filter(r => r.record?.check_in_at && !r.record?.check_out_at).length,
    done: rows.filter(r => r.record?.check_out_at).length,
    absent: rows.filter(r => !r.record).length,
  }

  const todayLabel = new Date().toLocaleDateString("vi-VN", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  })

  if (pageLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-slate-300" />
      </div>
    )
  }

  if (actorRole === "employee") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-slate-400 gap-3">
        <AlertCircle className="w-10 h-10 opacity-40" />
        <p className="text-base font-medium">Chức năng chỉ dành cho trưởng phòng / quản trị</p>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Điểm danh nhân viên</h1>
        <p className="text-sm text-slate-500 mt-0.5 capitalize">{todayLabel}</p>
        {department && (
          <p className="text-sm text-blue-600 font-medium mt-1 flex items-center gap-1.5">
            <Users className="w-4 h-4" />
            {department.name}
          </p>
        )}
      </div>

      {/* Tóm tắt */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
          <p className="text-2xl font-bold text-emerald-600">{summary.present}</p>
          <p className="text-xs text-slate-500 mt-0.5">Đang có mặt</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
          <p className="text-2xl font-bold text-slate-700">{summary.done}</p>
          <p className="text-xs text-slate-500 mt-0.5">Hoàn tất</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
          <p className="text-2xl font-bold text-red-500">{summary.absent}</p>
          <p className="text-xs text-slate-500 mt-0.5">Chưa chấm</p>
        </div>
      </div>

      {/* Tìm kiếm */}
      <div className="relative max-w-xs">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="Tìm tên hoặc mã NV..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-8 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Bảng */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50">
              <th className="text-left px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Nhân viên</th>
              <th className="text-left px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Giờ vào</th>
              <th className="text-left px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Giờ ra</th>
              <th className="text-left px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Trạng thái</th>
              <th className="text-right px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-400">Không có nhân viên</td>
              </tr>
            ) : filtered.map(({ employee: emp, record, loading, error }) => (
              <tr key={emp.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">{emp.full_name}</p>
                  <p className="text-xs text-slate-400 font-mono">{emp.employee_code}</p>
                  {error && (
                    <p className="text-xs text-red-500 mt-0.5 flex items-center gap-1">
                      <AlertCircle size={11} /> {error}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-600 tabular-nums">{formatTime(record?.check_in_at ?? null)}</td>
                <td className="px-4 py-3 text-slate-600 tabular-nums">{formatTime(record?.check_out_at ?? null)}</td>
                <td className="px-4 py-3">
                  {record ? (
                    <span className={cn("inline-flex items-center px-2 py-0.5 rounded text-xs font-medium", STATUS_COLOR[record.status] ?? "bg-slate-100 text-slate-600")}>
                      {STATUS_LABEL[record.status] ?? record.status}
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-400">
                      Chưa chấm
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {loading ? (
                    <Loader2 size={16} className="animate-spin text-slate-400 ml-auto" />
                  ) : !record?.check_in_at ? (
                    <button
                      onClick={() => handleCheckIn(emp.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors"
                    >
                      <LogIn size={13} /> Chấm vào
                    </button>
                  ) : !record?.check_out_at ? (
                    <button
                      onClick={() => handleCheckOut(emp.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors"
                    >
                      <LogOut size={13} /> Chấm ra
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">Hoàn tất</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
