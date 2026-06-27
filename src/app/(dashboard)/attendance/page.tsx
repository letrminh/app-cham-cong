"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Employee, AttendanceRecord } from "@/types"
import { Clock, LogIn, LogOut, Loader2, Users } from "lucide-react"
import Link from "next/link"
import { checkIn, checkOut } from "./actions"
import { cn } from "@/lib/utils"

const statusLabel: Record<string, string> = {
  present: "Có mặt",
  absent: "Vắng mặt",
  late: "Đi trễ",
  half_day: "Nửa ngày",
  leave: "Nghỉ phép",
}

const statusColor: Record<string, string> = {
  present: "bg-green-100 text-green-800",
  absent: "bg-red-100 text-red-800",
  late: "bg-yellow-100 text-yellow-800",
  half_day: "bg-blue-100 text-blue-800",
  leave: "bg-purple-100 text-purple-800",
}

function formatTime(isoString: string | null): string {
  if (!isoString) return "--:--"
  const d = new Date(isoString)
  return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false })
}

export default function AttendancePage() {
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [actorRole, setActorRole] = useState<string | null>(null)
  const [record, setRecord] = useState<AttendanceRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState(false)

  async function loadData() {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: emp } = await supabase
      .from("employees")
      .select("*")
      .eq("user_id", user.id)
      .single()

    if (emp) {
      setEmployee(emp)
      setActorRole(emp.role)
      const today = new Date().toISOString().slice(0, 10)
      const { data: att } = await supabase
        .from("attendance_records")
        .select("*")
        .eq("employee_id", emp.id)
        .eq("date", today)
        .maybeSingle()
      setRecord(att ?? null)
    }
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  async function handleCheckIn() {
    setError(null)
    setActionLoading(true)
    const result = await checkIn()
    if (result?.error) {
      setError(result.error)
    } else {
      await loadData()
    }
    setActionLoading(false)
  }

  async function handleCheckOut() {
    setError(null)
    setActionLoading(true)
    const result = await checkOut()
    if (result?.error) {
      setError(result.error)
    } else {
      await loadData()
    }
    setActionLoading(false)
  }

  const today = new Date().toLocaleDateString("vi-VN", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  })

  const checkedIn = !!record?.check_in_at
  const checkedOut = !!record?.check_out_at

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    )
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-8 space-y-6">
      <div className="text-center">
        <p className="text-sm text-gray-500 capitalize">{today}</p>
        <h1 className="text-2xl font-bold text-gray-900 mt-1">Chấm công</h1>
        {employee && (
          <p className="text-sm text-gray-600 mt-1">{employee.full_name}</p>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex justify-around">
        <div className="text-center">
          <p className="text-xs text-gray-500 mb-1">Giờ vào</p>
          <p className="text-xl font-semibold text-gray-800 flex items-center gap-1">
            <Clock className="w-4 h-4 text-green-500" />
            {formatTime(record?.check_in_at ?? null)}
          </p>
        </div>
        <div className="w-px bg-gray-100" />
        <div className="text-center">
          <p className="text-xs text-gray-500 mb-1">Giờ ra</p>
          <p className="text-xl font-semibold text-gray-800 flex items-center gap-1">
            <Clock className="w-4 h-4 text-red-400" />
            {formatTime(record?.check_out_at ?? null)}
          </p>
        </div>
      </div>

      {record?.status && (
        <div className="flex justify-center">
          <span className={cn("inline-flex items-center px-3 py-1 rounded-full text-sm font-medium", statusColor[record.status] ?? "bg-gray-100 text-gray-700")}>
            {statusLabel[record.status] ?? record.status}
          </span>
        </div>
      )}

      <div className="flex justify-center">
        {actionLoading ? (
          <div className="flex flex-col items-center gap-2 py-4">
            <Loader2 className="w-10 h-10 animate-spin text-gray-400" />
            <p className="text-sm text-gray-500">Đang xử lý...</p>
          </div>
        ) : !checkedIn ? (
          <button
            onClick={handleCheckIn}
            className="flex items-center gap-3 bg-green-500 hover:bg-green-600 active:bg-green-700 text-white text-lg font-semibold px-10 py-4 rounded-2xl shadow-md transition-colors"
          >
            <LogIn className="w-6 h-6" />
            Chấm vào
          </button>
        ) : !checkedOut ? (
          <button
            onClick={handleCheckOut}
            className="flex items-center gap-3 bg-red-500 hover:bg-red-600 active:bg-red-700 text-white text-lg font-semibold px-10 py-4 rounded-2xl shadow-md transition-colors"
          >
            <LogOut className="w-6 h-6" />
            Chấm ra
          </button>
        ) : (
          <div className="text-center py-4">
            <p className="text-green-600 font-medium text-base">Đã hoàn tất chấm công hôm nay</p>
          </div>
        )}
      </div>

      {actorRole && actorRole !== "employee" && (
        <div className="pt-2">
          <Link
            href="/attendance/manage"
            className="flex items-center justify-center gap-2 w-full py-3 rounded-2xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium transition-colors"
          >
            <Users className="w-4 h-4" />
            Điểm danh nhân viên
          </Link>
        </div>
      )}
    </div>
  )
}
