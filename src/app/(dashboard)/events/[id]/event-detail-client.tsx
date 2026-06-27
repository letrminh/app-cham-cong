"use client"

import { useState, useTransition } from "react"
import { Event, EventParticipant } from "@/types"
import {
  QrCode,
  LogIn,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Loader2,
  ChevronDown,
  MapPin,
  Copy,
  Check,
  UserCheck,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  updateRSVP,
  selfCheckIn,
  manualCheckIn,
  regenerateQrToken,
  deleteEvent,
} from "../actions"
import type { ParticipantWithEmployee } from "./page"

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

const rsvpLabel: Record<string, string> = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  declined: "Từ chối",
}

interface Props {
  event: Event
  participants: ParticipantWithEmployee[]
  myParticipant: ParticipantWithEmployee | null
  isAdmin: boolean
  eventStatus: "upcoming" | "ongoing" | "past"
}

function AttendanceSelect({
  participant,
  eventId,
}: {
  participant: ParticipantWithEmployee
  eventId: string
}) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [localStatus, setLocalStatus] = useState(participant.attendance_status)

  function select(status: string) {
    setOpen(false)
    setLocalStatus(status as EventParticipant["attendance_status"])
    startTransition(async () => {
      await manualCheckIn(participant.id, eventId, status, "")
    })
  }

  const current = localStatus
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        disabled={isPending}
        className={cn(
          "flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full transition-colors",
          current ? attendanceColor[current] : "bg-slate-100 text-slate-500"
        )}
      >
        {isPending ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : (
          <ChevronDown className="w-3 h-3" />
        )}
        {current ? attendanceLabel[current] : "Chưa điểm danh"}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg z-10 overflow-hidden min-w-36">
          {Object.entries(attendanceLabel).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => select(value)}
              className={cn(
                "w-full text-left px-3 py-2 text-xs hover:bg-slate-50 transition-colors",
                localStatus === value && "font-semibold"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function EventDetailClient({
  event,
  participants,
  myParticipant,
  isAdmin,
  eventStatus,
}: Props) {
  const [isPending, startTransition] = useTransition()
  const [gpsLoading, setGpsLoading] = useState(false)
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [searchQ, setSearchQ] = useState("")

  const checkinUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/api/events/${event.id}/checkin?token=${event.qr_token}`

  function copyUrl() {
    navigator.clipboard.writeText(checkinUrl).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  async function handleRSVP(status: "confirmed" | "declined") {
    setMsg(null)
    startTransition(async () => {
      const res = await updateRSVP(event.id, status)
      if (res?.error) setMsg({ type: "error", text: res.error })
      else setMsg({ type: "success", text: status === "confirmed" ? "Đã xác nhận tham gia!" : "Đã từ chối tham gia." })
    })
  }

  function handleSelfCheckIn() {
    setMsg(null)
    setGpsLoading(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false)
        startTransition(async () => {
          const res = await selfCheckIn(event.id, pos.coords.latitude, pos.coords.longitude)
          if (res?.error) setMsg({ type: "error", text: res.error })
          else setMsg({ type: "success", text: res.status === "late" ? "Điểm danh thành công (đến trễ)." : "Điểm danh thành công!" })
        })
      },
      (err) => {
        setGpsLoading(false)
        // Try without GPS
        startTransition(async () => {
          const res = await selfCheckIn(event.id, null, null)
          if (res?.error) setMsg({ type: "error", text: res.error })
          else setMsg({ type: "success", text: "Điểm danh thành công!" })
        })
      },
      { timeout: 8000 }
    )
  }

  async function handleRegenQR() {
    startTransition(async () => {
      await regenerateQrToken(event.id)
    })
  }

  async function handleDelete() {
    if (!confirm("Bạn chắc chắn muốn xóa sự kiện này? Hành động này không thể hoàn tác.")) return
    startTransition(async () => {
      await deleteEvent(event.id)
    })
  }

  const filteredParticipants = participants.filter(p => {
    if (!searchQ) return true
    const name = p.employees?.full_name?.toLowerCase() ?? ""
    const code = p.employees?.employee_code?.toLowerCase() ?? ""
    return name.includes(searchQ.toLowerCase()) || code.includes(searchQ.toLowerCase())
  })

  return (
    <div className="space-y-5">
      {msg && (
        <div className={cn(
          "rounded-lg px-4 py-3 text-sm border flex items-center gap-2",
          msg.type === "success" ? "bg-green-50 border-green-200 text-green-700" : "bg-red-50 border-red-200 text-red-700"
        )}>
          {msg.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
          {msg.text}
        </div>
      )}

      {/* My RSVP + Check-in (for participants) */}
      {myParticipant && (
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-700 mb-4 flex items-center gap-2">
            <UserCheck className="w-4 h-4" />
            Trạng thái của bạn
          </h3>

          <div className="flex flex-wrap gap-4 items-center">
            <div>
              <p className="text-xs text-slate-400 mb-1">RSVP</p>
              <span className={cn(
                "text-sm font-medium px-2.5 py-1 rounded-full",
                myParticipant.rsvp_status === "confirmed" ? "bg-green-100 text-green-700" :
                myParticipant.rsvp_status === "declined" ? "bg-red-100 text-red-700" :
                "bg-slate-100 text-slate-500"
              )}>
                {rsvpLabel[myParticipant.rsvp_status]}
              </span>
            </div>

            {myParticipant.attendance_status && (
              <div>
                <p className="text-xs text-slate-400 mb-1">Điểm danh</p>
                <span className={cn("text-sm font-medium px-2.5 py-1 rounded-full", attendanceColor[myParticipant.attendance_status])}>
                  {attendanceLabel[myParticipant.attendance_status]}
                </span>
              </div>
            )}

            {myParticipant.check_in_at && (
              <div>
                <p className="text-xs text-slate-400 mb-1">Giờ điểm danh</p>
                <span className="text-sm text-slate-600 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {new Date(myParticipant.check_in_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            )}
          </div>

          {/* RSVP buttons */}
          {eventStatus === "upcoming" && !myParticipant.check_in_at && (
            <div className="flex gap-2 mt-4">
              <button
                onClick={() => handleRSVP("confirmed")}
                disabled={isPending || myParticipant.rsvp_status === "confirmed"}
                className="flex items-center gap-1.5 text-sm font-medium px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg disabled:opacity-50 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                Xác nhận tham gia
              </button>
              <button
                onClick={() => handleRSVP("declined")}
                disabled={isPending || myParticipant.rsvp_status === "declined"}
                className="flex items-center gap-1.5 text-sm font-medium px-4 py-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg disabled:opacity-50 transition-colors"
              >
                <XCircle className="w-4 h-4" />
                Từ chối
              </button>
            </div>
          )}

          {/* Self check-in button */}
          {eventStatus === "ongoing" && !myParticipant.check_in_at && (
            <button
              onClick={handleSelfCheckIn}
              disabled={isPending || gpsLoading}
              className="mt-4 flex items-center gap-2 text-sm font-medium px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-50 transition-colors"
            >
              {gpsLoading || isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              {gpsLoading ? "Đang lấy vị trí..." : "Điểm danh ngay"}
            </button>
          )}
        </div>
      )}

      {/* QR Code section (admin only) */}
      {isAdmin && (
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-700 flex items-center gap-2">
              <QrCode className="w-4 h-4" />
              QR Check-in
            </h3>
            <button
              type="button"
              onClick={handleRegenQR}
              disabled={isPending}
              className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 border border-slate-200 px-2.5 py-1 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
              Tạo lại mã
            </button>
          </div>

          <div className="flex gap-5 items-start">
            {/* QR Placeholder visual */}
            <div className="w-32 h-32 bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl flex flex-col items-center justify-center shrink-0">
              <QrCode className="w-12 h-12 text-slate-400" />
              <p className="text-xs text-slate-400 mt-1 text-center px-2">QR Code</p>
            </div>

            <div className="flex-1 space-y-3">
              <div>
                <p className="text-xs text-slate-400 mb-1">Mã token</p>
                <code className="text-sm font-mono font-bold text-slate-700 bg-slate-100 px-2 py-1 rounded">
                  {event.qr_token}
                </code>
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-1 flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  URL điểm danh
                </p>
                <div className="flex items-start gap-2">
                  <p className="text-xs text-slate-600 break-all bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex-1 font-mono">
                    /api/events/{event.id}/checkin?token={event.qr_token}
                  </p>
                  <button
                    type="button"
                    onClick={copyUrl}
                    className="shrink-0 p-2 text-slate-400 hover:text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-400">
                Nhân viên quét mã QR trỏ đến URL trên để điểm danh có GPS. Tạo lại mã nếu cần thu hồi quyền truy cập cũ.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Participants table */}
      <div className="bg-white rounded-xl border border-slate-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-700">
            Danh sách tham dự ({participants.length})
          </h3>
          <input
            type="search"
            placeholder="Tìm tên / mã NV..."
            value={searchQ}
            onChange={e => setSearchQ(e.target.value)}
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 w-48"
          />
        </div>

        {participants.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <p className="text-sm">Chưa có người tham dự</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400 uppercase tracking-wide border-b border-slate-100">
                  <th className="px-5 py-3 font-medium">Nhân viên</th>
                  <th className="px-5 py-3 font-medium">Phòng ban</th>
                  <th className="px-5 py-3 font-medium">RSVP</th>
                  <th className="px-5 py-3 font-medium">Điểm danh</th>
                  <th className="px-5 py-3 font-medium">Giờ vào</th>
                  {myParticipant?.check_in_at && (
                    <th className="px-5 py-3 font-medium">Vị trí</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredParticipants.map(p => (
                  <tr key={p.id} className="hover:bg-slate-50 transition-colors">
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
                      {(p.employees as { departments?: { name: string } | null })?.departments?.name ?? "—"}
                    </td>
                    <td className="px-5 py-3">
                      <span className={cn(
                        "text-xs font-medium px-2 py-0.5 rounded-full",
                        p.rsvp_status === "confirmed" ? "bg-green-100 text-green-700" :
                        p.rsvp_status === "declined" ? "bg-red-100 text-red-700" :
                        "bg-slate-100 text-slate-500"
                      )}>
                        {rsvpLabel[p.rsvp_status]}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      {isAdmin && (eventStatus === "ongoing" || eventStatus === "past") ? (
                        <AttendanceSelect participant={p} eventId={event.id} />
                      ) : (
                        <span className={cn(
                          "text-xs font-medium px-2 py-0.5 rounded-full",
                          p.attendance_status ? attendanceColor[p.attendance_status] : "bg-slate-100 text-slate-400"
                        )}>
                          {p.attendance_status ? attendanceLabel[p.attendance_status] : "Chưa điểm danh"}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-slate-500 text-xs">
                      {p.check_in_at
                        ? new Date(p.check_in_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
                        : "—"}
                    </td>
                    {myParticipant?.check_in_at && (
                      <td className="px-5 py-3 text-slate-500 text-xs">
                        {p.location_lat && p.location_lng
                          ? <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-green-500" />GPS</span>
                          : "—"}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete event (admin only) */}
      {isAdmin && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleDelete}
            disabled={isPending}
            className="flex items-center gap-1.5 text-sm text-red-500 hover:text-red-700 hover:bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg transition-colors"
          >
            <XCircle className="w-4 h-4" />
            Xóa sự kiện
          </button>
        </div>
      )}
    </div>
  )
}
