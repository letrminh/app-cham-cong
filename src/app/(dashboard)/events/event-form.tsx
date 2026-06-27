"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Department, Employee, Event } from "@/types"
import { createEvent, updateEvent } from "./actions"
import { Calendar, MapPin, Users, Building, ChevronLeft, Loader2 } from "lucide-react"
import Link from "next/link"

const CATEGORIES = [
  { value: "conference", label: "Hội nghị" },
  { value: "training", label: "Đào tạo" },
  { value: "team_building", label: "Team Building" },
  { value: "seminar", label: "Hội thảo" },
  { value: "volunteer", label: "Tình nguyện" },
  { value: "other", label: "Khác" },
]

function toLocalDatetime(iso: string) {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

interface Props {
  departments: Pick<Department, "id" | "name">[]
  employees: Pick<Employee, "id" | "full_name" | "department_id">[]
  event?: Event
}

export default function EventForm({ departments, employees, event }: Props) {
  const isEdit = !!event
  const [scope, setScope] = useState<"company" | "department" | "individual">("company")
  const [selectedDepts, setSelectedDepts] = useState<string[]>([])
  const [selectedEmps, setSelectedEmps] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function toggleDept(id: string) {
    setSelectedDepts(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  function toggleEmp(id: string) {
    setSelectedEmps(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  async function handleSubmit(formData: FormData) {
    setError(null)

    // Inject scope + target_ids
    formData.set("scope", scope)
    if (scope === "department") {
      selectedDepts.forEach(id => formData.append("target_ids", id))
    } else if (scope === "individual") {
      selectedEmps.forEach(id => formData.append("target_ids", id))
    }

    startTransition(async () => {
      const result = isEdit
        ? await updateEvent(event.id, formData)
        : await createEvent(formData)

      if (result?.error) setError(result.error)
    })
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/events" className="text-slate-400 hover:text-slate-600">
          <ChevronLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-800">
            {isEdit ? "Chỉnh sửa sự kiện" : "Tạo sự kiện mới"}
          </h1>
          <p className="text-sm text-slate-500">Điền thông tin bên dưới</p>
        </div>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      <form action={handleSubmit} className="space-y-6">
        {/* Basic info */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-semibold text-slate-700 flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            Thông tin sự kiện
          </h2>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Tên sự kiện <span className="text-red-500">*</span>
            </label>
            <input
              name="title"
              defaultValue={event?.title}
              required
              placeholder="Nhập tên sự kiện..."
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Mô tả</label>
            <textarea
              name="description"
              defaultValue={event?.description ?? ""}
              rows={3}
              placeholder="Mô tả ngắn về sự kiện..."
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Phân loại <span className="text-red-500">*</span>
              </label>
              <select
                name="category"
                defaultValue={event?.category ?? ""}
                required
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Chọn phân loại...</option>
                {CATEGORIES.map(c => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                Địa điểm
              </label>
              <input
                name="location"
                defaultValue={event?.location ?? ""}
                placeholder="Địa điểm tổ chức..."
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Thời gian bắt đầu <span className="text-red-500">*</span>
              </label>
              <input
                type="datetime-local"
                name="start_at"
                defaultValue={event ? toLocalDatetime(event.start_at) : ""}
                required
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Thời gian kết thúc <span className="text-red-500">*</span>
              </label>
              <input
                type="datetime-local"
                name="end_at"
                defaultValue={event ? toLocalDatetime(event.end_at) : ""}
                required
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="is_mandatory"
              name="is_mandatory"
              defaultChecked={event?.is_mandatory}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="is_mandatory" className="text-sm text-slate-700">
              Sự kiện bắt buộc tham dự
            </label>
          </div>
        </div>

        {/* Participants — only for new events */}
        {!isEdit && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="font-semibold text-slate-700 flex items-center gap-2">
              <Users className="w-4 h-4" />
              Đối tượng tham dự
            </h2>

            <div className="flex gap-3">
              {(["company", "department", "individual"] as const).map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScope(s)}
                  className={`flex-1 py-2 text-sm rounded-lg border font-medium transition-colors ${
                    scope === s
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white text-slate-600 border-slate-200 hover:border-blue-300"
                  }`}
                >
                  {s === "company" ? "Toàn công ty" : s === "department" ? "Phòng ban" : "Cá nhân"}
                </button>
              ))}
            </div>

            {scope === "department" && (
              <div>
                <p className="text-xs text-slate-500 mb-2">Chọn phòng ban (có thể chọn nhiều):</p>
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                  {departments.map(d => (
                    <label
                      key={d.id}
                      className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer text-sm transition-colors ${
                        selectedDepts.includes(d.id)
                          ? "bg-blue-50 border-blue-300 text-blue-700"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={selectedDepts.includes(d.id)}
                        onChange={() => toggleDept(d.id)}
                      />
                      <Building className="w-3.5 h-3.5 shrink-0" />
                      {d.name}
                    </label>
                  ))}
                </div>
                {selectedDepts.length > 0 && (
                  <p className="text-xs text-blue-600 mt-2">Đã chọn {selectedDepts.length} phòng ban</p>
                )}
              </div>
            )}

            {scope === "individual" && (
              <div>
                <p className="text-xs text-slate-500 mb-2">Chọn nhân viên (có thể chọn nhiều):</p>
                <div className="max-h-56 overflow-y-auto space-y-1">
                  {employees.map(e => (
                    <label
                      key={e.id}
                      className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-sm transition-colors ${
                        selectedEmps.includes(e.id)
                          ? "bg-blue-50 border-blue-300 text-blue-700"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={selectedEmps.includes(e.id)}
                        onChange={() => toggleEmp(e.id)}
                      />
                      <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-600 shrink-0">
                        {e.full_name[0]}
                      </div>
                      {e.full_name}
                    </label>
                  ))}
                </div>
                {selectedEmps.length > 0 && (
                  <p className="text-xs text-blue-600 mt-2">Đã chọn {selectedEmps.length} nhân viên</p>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex gap-3 justify-end">
          <Link
            href="/events"
            className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Hủy
          </Link>
          <button
            type="submit"
            disabled={isPending}
            className="flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors"
          >
            {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            {isEdit ? "Lưu thay đổi" : "Tạo sự kiện"}
          </button>
        </div>
      </form>
    </div>
  )
}
