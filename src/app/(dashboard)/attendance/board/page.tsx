"use client"

import { useState, useEffect, useRef } from "react"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { AttendanceRecord } from "@/types"
import { cn } from "@/lib/utils"

const STATUS_CONFIG = {
  present:  { label: "Đủ công",   color: "bg-emerald-500", text: "text-emerald-700", bg: "bg-emerald-50",  border: "border-emerald-200" },
  late:     { label: "Đi muộn",   color: "bg-amber-400",   text: "text-amber-700",   bg: "bg-amber-50",    border: "border-amber-200"   },
  absent:   { label: "Vắng",      color: "bg-red-500",     text: "text-red-700",     bg: "bg-red-50",      border: "border-red-200"     },
  half_day: { label: "Nửa ngày",  color: "bg-sky-400",     text: "text-sky-700",     bg: "bg-sky-50",      border: "border-sky-200"     },
  leave:    { label: "Nghỉ phép", color: "bg-violet-500",  text: "text-violet-700",  bg: "bg-violet-50",   border: "border-violet-200"  },
}

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]

function formatTime(iso: string | null) {
  if (!iso) return "—"
  return new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
}

function toLocalDateStr(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export default function AttendanceBoardPage() {
  const today = new Date()
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth())
  const [records, setRecords] = useState<AttendanceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [popover, setPopover] = useState<{ record: AttendanceRecord; x: number; y: number } | null>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    async function fetchData() {
      setLoading(true)
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      const { data: emp } = await supabase
        .from("employees")
        .select("id")
        .eq("user_id", user.id)
        .single()
      if (!emp) { setLoading(false); return }

      const startDate = `${year}-${String(month + 1).padStart(2, "0")}-01`
      const lastDay = new Date(year, month + 1, 0).getDate()
      const endDate = `${year}-${String(month + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`

      const { data } = await supabase
        .from("attendance_records")
        .select("*")
        .eq("employee_id", emp.id)
        .gte("date", startDate)
        .lte("date", endDate)

      setRecords(data ?? [])
      setLoading(false)
    }
    fetchData()
  }, [year, month])

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPopover(null)
      }
    }
    if (popover) document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [popover])

  function prevMonth() {
    if (month === 0) { setYear(y => y - 1); setMonth(11) }
    else setMonth(m => m - 1)
    setPopover(null)
  }
  function nextMonth() {
    if (month === 11) { setYear(y => y + 1); setMonth(0) }
    else setMonth(m => m + 1)
    setPopover(null)
  }

  const recordMap = Object.fromEntries(records.map(r => [r.date, r]))

  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const startDow = (firstDay.getDay() + 6) % 7
  const totalDays = lastDay.getDate()
  const todayStr = toLocalDateStr(today)

  const cells: (number | null)[] = [
    ...Array(startDow).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const counts = { present: 0, late: 0, absent: 0, half_day: 0, leave: 0 }
  records.forEach(r => { if (r.status in counts) counts[r.status as keyof typeof counts]++ })

  const stats = [
    { key: "present",  label: "Đủ công",   count: counts.present  },
    { key: "late",     label: "Đi muộn",   count: counts.late     },
    { key: "absent",   label: "Vắng",      count: counts.absent   },
    { key: "half_day", label: "Nửa ngày",  count: counts.half_day },
    { key: "leave",    label: "Nghỉ phép", count: counts.leave    },
  ] as const

  function handleDayClick(e: React.MouseEvent<HTMLButtonElement>, dateStr: string) {
    const record = recordMap[dateStr]
    if (!record) return
    const rect = e.currentTarget.getBoundingClientRect()
    setPopover({ record, x: rect.left + rect.width / 2, y: rect.bottom + window.scrollY + 8 })
  }

  const monthLabel = new Date(year, month).toLocaleDateString("vi-VN", { month: "long", year: "numeric" })

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-slate-800 tracking-tight">Bảng công</h1>
          <p className="text-sm text-slate-500 mt-0.5">Lịch chấm công theo tháng</p>
        </div>

        <div className="flex items-center justify-between mb-5">
          <button
            onClick={prevMonth}
            className="p-2 rounded-lg hover:bg-slate-200 transition-colors text-slate-600"
            aria-label="Tháng trước"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="text-base font-semibold text-slate-700 capitalize">{monthLabel}</span>
          <button
            onClick={nextMonth}
            className="p-2 rounded-lg hover:bg-slate-200 transition-colors text-slate-600"
            aria-label="Tháng sau"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mb-5">
          {stats.map(s => {
            const cfg = STATUS_CONFIG[s.key]
            return (
              <div
                key={s.key}
                className={cn("flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm font-medium", cfg.bg, cfg.border, cfg.text)}
              >
                <span className={cn("w-2 h-2 rounded-full shrink-0", cfg.color)} />
                {s.label}
                <span className="font-semibold tabular-nums">{s.count}</span>
              </div>
            )
          })}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="grid grid-cols-7 border-b border-slate-100">
            {WEEKDAYS.map(d => (
              <div
                key={d}
                className={cn(
                  "py-2 text-center text-xs font-semibold tracking-wide",
                  d === "CN" ? "text-rose-400" : "text-slate-400"
                )}
              >
                {d}
              </div>
            ))}
          </div>

          {loading ? (
            <div className="h-64 flex items-center justify-center text-slate-400 text-sm">Đang tải...</div>
          ) : (
            <div className="grid grid-cols-7">
              {cells.map((day, idx) => {
                if (day === null) {
                  return <div key={`empty-${idx}`} className="aspect-square border-b border-r border-slate-50 last:border-r-0" />
                }

                const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
                const isToday = dateStr === todayStr
                const isFuture = dateStr > todayStr
                const record = recordMap[dateStr]
                const cfg = record ? STATUS_CONFIG[record.status] : null
                const dow = (idx) % 7
                const isSunday = dow === 6

                return (
                  <button
                    key={dateStr}
                    onClick={e => handleDayClick(e, dateStr)}
                    disabled={!record}
                    className={cn(
                      "relative aspect-square flex flex-col items-center justify-center gap-1 border-b border-r border-slate-50 last:border-r-0 transition-colors",
                      record ? "cursor-pointer hover:bg-slate-50" : "cursor-default",
                      isToday && "ring-2 ring-inset ring-blue-400",
                    )}
                    aria-label={dateStr}
                  >
                    <span className={cn(
                      "text-xs font-medium tabular-nums leading-none",
                      isFuture ? "text-slate-300" : isToday ? "text-blue-600 font-semibold" : isSunday ? "text-rose-400" : "text-slate-600"
                    )}>
                      {day}
                    </span>
                    {cfg && (
                      <span className={cn("w-2 h-2 rounded-full shrink-0", cfg.color)} />
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5">
          {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
            <div key={key} className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className={cn("w-2.5 h-2.5 rounded-full", cfg.color)} />
              {cfg.label}
            </div>
          ))}
        </div>
      </div>

      {popover && (
        <div
          ref={popoverRef}
          className="fixed z-50 bg-white rounded-xl border border-slate-200 shadow-lg p-4 w-60"
          style={{ left: Math.min(popover.x - 120, window.innerWidth - 256), top: popover.y }}
        >
          <button
            onClick={() => setPopover(null)}
            className="absolute top-2.5 right-2.5 text-slate-400 hover:text-slate-600"
            aria-label="Đóng"
          >
            <X size={14} />
          </button>
          {(() => {
            const r = popover.record
            const cfg = STATUS_CONFIG[r.status]
            return (
              <>
                <div className="flex items-center gap-2 mb-3">
                  <span className={cn("w-2.5 h-2.5 rounded-full shrink-0", cfg.color)} />
                  <span className={cn("text-xs font-semibold uppercase tracking-wide", cfg.text)}>
                    {cfg.label}
                  </span>
                </div>
                <div className="space-y-1.5 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Ngày</span>
                    <span className="font-medium tabular-nums">
                      {new Date(r.date).toLocaleDateString("vi-VN")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Vào</span>
                    <span className="font-medium tabular-nums">{formatTime(r.check_in_at)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Ra</span>
                    <span className="font-medium tabular-nums">{formatTime(r.check_out_at)}</span>
                  </div>
                  {r.note && (
                    <div className="pt-1.5 border-t border-slate-100 text-slate-500 leading-relaxed">
                      {r.note}
                    </div>
                  )}
                </div>
              </>
            )
          })()}
        </div>
      )}
    </div>
  )
}
