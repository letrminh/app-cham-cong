"use client"

import { useEffect, useState } from "react"
import { Clock, AlertCircle, Pencil, Trash2, Plus, X } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { Shift, Department } from "@/types"
import { createShift, updateShift, deleteShift, assignShiftToDepartment } from "./actions"

export default function ShiftsPage() {
  const [shifts, setShifts] = useState<Shift[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editShift, setEditShift] = useState<Shift | null>(null)
  const [selectedDeptId, setSelectedDeptId] = useState("")
  const [selectedShiftId, setSelectedShiftId] = useState("")
  const [loading, setLoading] = useState(true)
  const [assigning, setAssigning] = useState(false)

  async function load() {
    const supabase = createClient()
    const [{ data: s }, { data: d }] = await Promise.all([
      supabase.from("shifts").select("*").order("created_at"),
      supabase.from("departments").select("*").order("name"),
    ])
    setShifts(s ?? [])
    setDepartments(d ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  function openCreate() {
    setEditShift(null)
    setModalOpen(true)
  }

  function openEdit(shift: Shift) {
    setEditShift(shift)
    setModalOpen(true)
  }

  async function handleDelete(id: string) {
    if (!confirm("Xóa ca này?")) return
    await deleteShift(id)
    load()
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    if (editShift) {
      await updateShift(editShift.id, fd)
    } else {
      await createShift(fd)
    }
    setModalOpen(false)
    load()
  }

  async function handleAssign() {
    if (!selectedDeptId || !selectedShiftId) return
    setAssigning(true)
    await assignShiftToDepartment(selectedDeptId, selectedShiftId)
    setAssigning(false)
    alert("Gán ca thành công!")
  }

  function formatTime(t: string) {
    return t?.slice(0, 5) ?? "--:--"
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Quản lý ca làm việc</h1>
          <p className="text-sm text-gray-500 mt-1">Cấu hình và phân công ca làm việc cho nhân viên</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus size={16} />
          Thêm ca
        </button>
      </div>

      {loading ? (
        <div className="text-center py-16 text-gray-400">Đang tải...</div>
      ) : shifts.length === 0 ? (
        <div className="text-center py-16 text-gray-400">Chưa có ca làm việc nào</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {shifts.map((shift) => (
            <div key={shift.id} className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <h3 className="font-bold text-gray-900 text-lg">{shift.name}</h3>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEdit(shift)}
                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    onClick={() => handleDelete(shift.id)}
                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
                <Clock size={14} className="text-blue-500 flex-shrink-0" />
                <span>{formatTime(shift.check_in_time)} — {formatTime(shift.check_out_time)}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <AlertCircle size={14} className="text-amber-500 flex-shrink-0" />
                <span>Trễ sau {shift.late_threshold_minutes} phút</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Gán ca theo phòng ban</h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <select
            value={selectedDeptId}
            onChange={(e) => setSelectedDeptId(e.target.value)}
            className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">-- Chọn phòng ban --</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <select
            value={selectedShiftId}
            onChange={(e) => setSelectedShiftId(e.target.value)}
            className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">-- Chọn ca --</option>
            {shifts.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({formatTime(s.check_in_time)} — {formatTime(s.check_out_time)})</option>
            ))}
          </select>
          <button
            onClick={handleAssign}
            disabled={!selectedDeptId || !selectedShiftId || assigning}
            className="px-5 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
          >
            {assigning ? "Đang gán..." : "Áp dụng"}
          </button>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-900">
                {editShift ? "Chỉnh sửa ca" : "Thêm ca mới"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tên ca</label>
                <input
                  name="name"
                  required
                  defaultValue={editShift?.name ?? ""}
                  placeholder="VD: Ca sáng"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Giờ vào</label>
                <input
                  name="check_in_time"
                  type="time"
                  required
                  defaultValue={editShift?.check_in_time?.slice(0, 5) ?? ""}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Giờ ra</label>
                <input
                  name="check_out_time"
                  type="time"
                  required
                  defaultValue={editShift?.check_out_time?.slice(0, 5) ?? ""}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Ngưỡng trễ (phút)</label>
                <input
                  name="late_threshold_minutes"
                  type="number"
                  min={0}
                  required
                  defaultValue={editShift?.late_threshold_minutes ?? 15}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  {editShift ? "Lưu thay đổi" : "Tạo ca"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
