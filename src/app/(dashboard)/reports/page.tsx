"use client"

import { useState, useEffect, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Employee, Department, AttendanceRecord } from "@/types"
import { FileSpreadsheet, FileDown, Search, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

interface EmployeeReport {
  employee: Employee
  department: Department | null
  totalDays: number
  present: number
  late: number
  absent: number
  halfDay: number
  leave: number
  attendance: number
}

function getWorkingDays(year: number, month: number): number {
  const days: number[] = []
  const d = new Date(year, month - 1, 1)
  while (d.getMonth() === month - 1) {
    const dow = d.getDay()
    if (dow !== 0 && dow !== 6) days.push(d.getDate())
    d.setDate(d.getDate() + 1)
  }
  return days.length
}

function AttendanceBadge({ value }: { value: number }) {
  const color =
    value >= 90
      ? "text-emerald-400 bg-emerald-400/10"
      : value >= 75
      ? "text-yellow-400 bg-yellow-400/10"
      : "text-red-400 bg-red-400/10"
  return (
    <span
      className={cn(
        "inline-block px-2 py-0.5 rounded text-xs font-semibold tabular-nums",
        color
      )}
    >
      {value.toFixed(1)}%
    </span>
  )
}

function StatChip({
  label,
  value,
  accent,
}: {
  label: string
  value: number
  accent: string
}) {
  return (
    <div
      className="flex flex-col gap-1 px-5 py-4 rounded-xl border"
      style={{
        background: "rgba(30,41,59,0.7)",
        borderColor: "rgba(51,65,85,0.8)",
      }}
    >
      <span className="text-xs font-medium tracking-wide uppercase text-slate-400">
        {label}
      </span>
      <span
        className="text-2xl font-bold tabular-nums"
        style={{ color: accent }}
      >
        {value}
      </span>
    </div>
  )
}

function SkeletonRow() {
  return (
    <tr>
      {Array.from({ length: 9 }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div
            className="h-4 rounded animate-pulse"
            style={{
              background: "rgba(51,65,85,0.6)",
              width: i === 0 ? "140px" : i === 1 ? "100px" : "60px",
            }}
          />
        </td>
      ))}
    </tr>
  )
}

export default function ReportsPage() {
  const now = new Date()
  const [selectedYear, setSelectedYear] = useState(now.getFullYear())
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1)
  const [selectedDept, setSelectedDept] = useState<string>("all")
  const [departments, setDepartments] = useState<Department[]>([])
  const [reports, setReports] = useState<EmployeeReport[]>([])
  const [loading, setLoading] = useState(false)
  const [fetched, setFetched] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    async function loadDepts() {
      const { data } = await supabase
        .from("departments")
        .select("*")
        .order("name")
      if (data) setDepartments(data as Department[])
    }
    loadDepts()
  }, [])

  const fetchReport = useCallback(async () => {
    setLoading(true)
    setFetched(false)
    try {
      const startDate = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-01`
      const lastDay = new Date(selectedYear, selectedMonth, 0).getDate()
      const endDate = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-${lastDay}`

      let empQuery = supabase
        .from("employees")
        .select("*")
        .eq("is_active", true)
        .order("full_name")

      if (selectedDept !== "all") {
        empQuery = empQuery.eq("department_id", selectedDept)
      }

      const { data: employees } = await empQuery

      if (!employees || employees.length === 0) {
        setReports([])
        setLoading(false)
        setFetched(true)
        return
      }

      const empIds = employees.map((e: Employee) => e.id)

      const { data: records } = await supabase
        .from("attendance_records")
        .select("*")
        .in("employee_id", empIds)
        .gte("date", startDate)
        .lte("date", endDate)

      const workingDays = getWorkingDays(selectedYear, selectedMonth)
      const deptMap = new Map(departments.map((d) => [d.id, d]))

      const result: EmployeeReport[] = (employees as Employee[]).map((emp) => {
        const empRecords = ((records as AttendanceRecord[]) || []).filter(
          (r) => r.employee_id === emp.id
        )
        const present = empRecords.filter((r) => r.status === "present").length
        const late = empRecords.filter((r) => r.status === "late").length
        const absent = empRecords.filter((r) => r.status === "absent").length
        const halfDay = empRecords.filter((r) => r.status === "half_day").length
        const leave = empRecords.filter((r) => r.status === "leave").length
        const totalDays = present + late + halfDay
        const attendance =
          workingDays > 0 ? ((present + late) / workingDays) * 100 : 0
        return {
          employee: emp,
          department: deptMap.get(emp.department_id) || null,
          totalDays,
          present,
          late,
          absent,
          halfDay,
          leave,
          attendance,
        }
      })

      result.sort((a, b) => {
        const da = a.department?.name || ""
        const db = b.department?.name || ""
        if (da !== db) return da.localeCompare(db, "vi")
        return a.employee.full_name.localeCompare(b.employee.full_name, "vi")
      })

      setReports(result)
    } finally {
      setLoading(false)
      setFetched(true)
    }
  }, [selectedYear, selectedMonth, selectedDept, departments])

  const totalNgayCong = reports.reduce((s, r) => s + r.totalDays, 0)
  const totalDiMuon = reports.reduce((s, r) => s + r.late, 0)
  const totalVang = reports.reduce((s, r) => s + r.absent, 0)
  const totalNghiPhep = reports.reduce((s, r) => s + r.leave, 0)

  const months = Array.from({ length: 12 }, (_, i) => i + 1)
  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]

  function exportCSV() {
    const header = [
      "Nhân viên",
      "Mã NV",
      "Phòng ban",
      "Tổng ngày công",
      "Đủ công",
      "Đi muộn",
      "Vắng",
      "Nửa ngày",
      "Nghỉ phép",
      "Tỉ lệ chuyên cần (%)",
    ].join(",")
    const rows = reports.map((r) =>
      [
        `"${r.employee.full_name}"`,
        r.employee.employee_code,
        `"${r.department?.name || ""}"`,
        r.totalDays,
        r.present,
        r.late,
        r.absent,
        r.halfDay,
        r.leave,
        r.attendance.toFixed(1),
      ].join(",")
    )
    const csv = [header, ...rows].join("\n")
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `bao-cao-cong-${selectedYear}-${String(selectedMonth).padStart(2, "0")}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  function exportPDF() {
    window.print()
  }

  return (
    <div
      className="min-h-screen px-6 py-8"
      style={{ background: "#0F172A", color: "#F8FAFC" }}
    >
      <style>{`
        @media print {
          body { background: #fff !important; color: #000 !important; }
          .no-print { display: none !important; }
          table { font-size: 11px; }
          th, td { border: 1px solid #ccc !important; padding: 4px 8px !important; }
        }
        select { appearance: none; -webkit-appearance: none; }
      `}</style>

      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <h1
            className="text-2xl font-bold tracking-tight"
            style={{ color: "#F8FAFC" }}
          >
            Báo cáo tổng hợp công
          </h1>
          <p className="text-sm mt-1" style={{ color: "#94A3B8" }}>
            Thống kê chấm công theo tháng và phòng ban
          </p>
        </div>

        <div
          className="no-print flex flex-wrap items-end gap-3 p-4 rounded-xl border"
          style={{
            background: "rgba(30,41,59,0.7)",
            borderColor: "rgba(51,65,85,0.8)",
          }}
        >
          <div className="flex flex-col gap-1">
            <label
              className="text-xs font-medium tracking-wide uppercase"
              style={{ color: "#94A3B8" }}
            >
              Tháng
            </label>
            <div className="relative">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="pl-3 pr-8 py-2 rounded-lg text-sm font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
                style={{
                  background: "#1E293B",
                  border: "1px solid rgba(51,65,85,0.9)",
                  color: "#F8FAFC",
                  minWidth: "90px",
                }}
              >
                {months.map((m) => (
                  <option key={m} value={m}>
                    Tháng {m}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: "#64748B" }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label
              className="text-xs font-medium tracking-wide uppercase"
              style={{ color: "#94A3B8" }}
            >
              Năm
            </label>
            <div className="relative">
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="pl-3 pr-8 py-2 rounded-lg text-sm font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
                style={{
                  background: "#1E293B",
                  border: "1px solid rgba(51,65,85,0.9)",
                  color: "#F8FAFC",
                  minWidth: "90px",
                }}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: "#64748B" }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label
              className="text-xs font-medium tracking-wide uppercase"
              style={{ color: "#94A3B8" }}
            >
              Phòng ban
            </label>
            <div className="relative">
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="pl-3 pr-8 py-2 rounded-lg text-sm font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
                style={{
                  background: "#1E293B",
                  border: "1px solid rgba(51,65,85,0.9)",
                  color: "#F8FAFC",
                  minWidth: "160px",
                }}
              >
                <option value="all">Tất cả phòng ban</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: "#64748B" }}
              />
            </div>
          </div>

          <button
            onClick={fetchReport}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-1 focus:ring-offset-slate-900 disabled:opacity-60"
            style={{ background: "#3B82F6", color: "#fff" }}
          >
            <Search size={15} />
            {loading ? "Đang tải..." : "Xem báo cáo"}
          </button>

          {fetched && reports.length > 0 && (
            <div className="flex items-center gap-2 ml-auto">
              <button
                onClick={exportCSV}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-emerald-400"
                style={{
                  background: "rgba(34,197,94,0.12)",
                  border: "1px solid rgba(34,197,94,0.3)",
                  color: "#4ADE80",
                }}
              >
                <FileSpreadsheet size={15} />
                Xuất Excel
              </button>
              <button
                onClick={exportPDF}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-sky-400"
                style={{
                  background: "rgba(56,189,248,0.12)",
                  border: "1px solid rgba(56,189,248,0.3)",
                  color: "#38BDF8",
                }}
              >
                <FileDown size={15} />
                Xuất PDF
              </button>
            </div>
          )}
        </div>

        {fetched && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatChip label="Tổng ngày công" value={totalNgayCong} accent="#60A5FA" />
            <StatChip label="Đi muộn" value={totalDiMuon} accent="#FACC15" />
            <StatChip label="Vắng mặt" value={totalVang} accent="#F87171" />
            <StatChip label="Nghỉ phép" value={totalNghiPhep} accent="#A78BFA" />
          </div>
        )}

        <div
          className="rounded-xl border overflow-hidden"
          style={{ borderColor: "rgba(51,65,85,0.8)" }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm" style={{ minWidth: "780px" }}>
              <thead>
                <tr
                  style={{
                    background: "rgba(15,23,42,0.9)",
                    borderBottom: "1px solid rgba(51,65,85,0.8)",
                  }}
                >
                  {[
                    "Nhân viên",
                    "Phòng ban",
                    "Tổng ngày công",
                    "Đủ công",
                    "Đi muộn",
                    "Vắng",
                    "Nửa ngày",
                    "Nghỉ phép",
                    "Tỉ lệ chuyên cần",
                  ].map((col, i) => (
                    <th
                      key={col}
                      className="px-4 py-3 text-left text-xs font-semibold tracking-wider uppercase"
                      style={{
                        color: "#64748B",
                        textAlign: i >= 2 ? "center" : "left",
                      }}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading
                  ? Array.from({ length: 6 }).map((_, i) => (
                      <SkeletonRow key={i} />
                    ))
                  : !fetched
                  ? (
                      <tr>
                        <td
                          colSpan={9}
                          className="text-center py-16 text-sm"
                          style={{ color: "#475569" }}
                        >
                          Chọn tháng và phòng ban, sau đó nhấn "Xem báo cáo"
                        </td>
                      </tr>
                    )
                  : reports.length === 0
                  ? (
                      <tr>
                        <td
                          colSpan={9}
                          className="text-center py-16 text-sm"
                          style={{ color: "#475569" }}
                        >
                          Không có dữ liệu cho kỳ này
                        </td>
                      </tr>
                    )
                  : reports.map((r, idx) => {
                      const prevDept = idx > 0 ? reports[idx - 1].department?.id : null
                      const newDept = r.department?.id !== prevDept
                      return (
                        <>
                          {newDept && r.department && (
                            <tr
                              key={`dept-${r.department.id}`}
                              style={{
                                background: "rgba(30,41,59,0.4)",
                                borderTop:
                                  idx > 0
                                    ? "1px solid rgba(51,65,85,0.5)"
                                    : undefined,
                              }}
                            >
                              <td
                                colSpan={9}
                                className="px-4 py-2 text-xs font-bold tracking-widest uppercase"
                                style={{ color: "#60A5FA" }}
                              >
                                {r.department.name}
                              </td>
                            </tr>
                          )}
                          <tr
                            key={r.employee.id}
                            className="transition-colors"
                            style={{
                              background:
                                idx % 2 === 0
                                  ? "rgba(30,41,59,0.5)"
                                  : "rgba(15,23,42,0.5)",
                              borderBottom: "1px solid rgba(51,65,85,0.3)",
                            }}
                            onMouseEnter={(e) => {
                              ;(e.currentTarget as HTMLTableRowElement).style.background =
                                "rgba(59,130,246,0.08)"
                            }}
                            onMouseLeave={(e) => {
                              ;(e.currentTarget as HTMLTableRowElement).style.background =
                                idx % 2 === 0
                                  ? "rgba(30,41,59,0.5)"
                                  : "rgba(15,23,42,0.5)"
                            }}
                          >
                            <td className="px-4 py-3">
                              <div
                                className="font-medium"
                                style={{ color: "#F1F5F9" }}
                              >
                                {r.employee.full_name}
                              </div>
                              <div
                                className="text-xs mt-0.5"
                                style={{ color: "#64748B" }}
                              >
                                {r.employee.employee_code}
                              </div>
                            </td>
                            <td
                              className="px-4 py-3 text-sm"
                              style={{ color: "#94A3B8" }}
                            >
                              {r.department?.name || "—"}
                            </td>
                            <td
                              className="px-4 py-3 text-center tabular-nums font-semibold"
                              style={{ color: "#F1F5F9" }}
                            >
                              {r.totalDays}
                            </td>
                            <td
                              className="px-4 py-3 text-center tabular-nums"
                              style={{ color: "#4ADE80" }}
                            >
                              {r.present}
                            </td>
                            <td
                              className="px-4 py-3 text-center tabular-nums"
                              style={{ color: "#FACC15" }}
                            >
                              {r.late}
                            </td>
                            <td
                              className="px-4 py-3 text-center tabular-nums"
                              style={{ color: "#F87171" }}
                            >
                              {r.absent}
                            </td>
                            <td
                              className="px-4 py-3 text-center tabular-nums"
                              style={{ color: "#94A3B8" }}
                            >
                              {r.halfDay}
                            </td>
                            <td
                              className="px-4 py-3 text-center tabular-nums"
                              style={{ color: "#A78BFA" }}
                            >
                              {r.leave}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <AttendanceBadge value={r.attendance} />
                            </td>
                          </tr>
                        </>
                      )
                    })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
