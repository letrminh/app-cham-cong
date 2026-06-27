"use client"

import { useState, useTransition } from "react"
import { Users, Pencil, Trash2, Plus, X, Building2, LayoutGrid, List } from "lucide-react"
import { Department } from "@/types"
import { createDepartment, updateDepartment, deleteDepartment } from "./actions"
import { cn } from "@/lib/utils"

type Layout = "card" | "table"

interface Props {
  departments: Department[]
  employeeCountByDept: Record<string, number>
  managerByDept: Record<string, string>
  isAdmin: boolean
}

interface ModalState {
  open: boolean
  mode: "create" | "edit"
  dept?: Department
}

export default function DepartmentsClient({ departments, employeeCountByDept, managerByDept, isAdmin }: Props) {
  const [modal, setModal] = useState<ModalState>({ open: false, mode: "create" })
  const [error, setError] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [layout, setLayout] = useState<Layout>("card")

  function openCreate() {
    setError(null)
    setModal({ open: true, mode: "create" })
  }

  function openEdit(dept: Department) {
    setError(null)
    setModal({ open: true, mode: "edit", dept })
  }

  function closeModal() {
    setModal({ open: false, mode: "create" })
    setError(null)
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    setError(null)
    startTransition(async () => {
      const result = modal.mode === "create"
        ? await createDepartment(formData)
        : await updateDepartment(modal.dept!.id, formData)
      if (result?.error) {
        setError(result.error)
      } else {
        closeModal()
      }
    })
  }

  function handleDelete(id: string) {
    if (!confirm("Bạn có chắc muốn xóa phòng ban này?")) return
    setDeleteError(null)
    startTransition(async () => {
      const result = await deleteDepartment(id)
      if (result?.error) setDeleteError(result.error)
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Phòng ban</h1>
          <p className="text-sm text-slate-500 mt-1">Quản lý các phòng ban trong tổ chức</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
            <button
              onClick={() => setLayout("card")}
              className={cn("p-2 transition-colors", layout === "card" ? "bg-blue-600 text-white" : "text-slate-500 hover:bg-slate-50")}
              title="Dạng thẻ"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLayout("table")}
              className={cn("p-2 transition-colors", layout === "table" ? "bg-blue-600 text-white" : "text-slate-500 hover:bg-slate-50")}
              title="Dạng bảng"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
          {isAdmin && (
            <button
              onClick={openCreate}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Thêm phòng ban
            </button>
          )}
        </div>
      </div>

      {deleteError && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg flex items-center justify-between">
          <span>{deleteError}</span>
          <button onClick={() => setDeleteError(null)}><X className="w-4 h-4" /></button>
        </div>
      )}

      {departments.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
          <Building2 className="w-14 h-14 mb-4 opacity-30" />
          <p className="text-lg font-medium">Chưa có phòng ban nào</p>
          {isAdmin && (
            <button onClick={openCreate} className="mt-4 text-blue-600 hover:underline text-sm">
              Thêm phòng ban đầu tiên
            </button>
          )}
        </div>
      ) : layout === "card" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.map((dept) => (
            <div key={dept.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800 truncate">{dept.name}</p>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">{dept.code}</p>
                </div>
                {isAdmin && (
                  <div className="flex gap-1 shrink-0">
                    <button
                      onClick={() => openEdit(dept)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(dept.id)}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-slate-500 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
              <div className="mt-4 flex items-center gap-4 text-sm text-slate-600">
                <span className="flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-slate-400" />
                  {employeeCountByDept[dept.id] ?? 0} nhân viên
                </span>
              </div>
              {managerByDept[dept.id] && (
                <p className="mt-2 text-xs text-slate-500">
                  Trưởng phòng: <span className="font-medium text-slate-700">{managerByDept[dept.id]}</span>
                </p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="text-left px-4 py-3 font-medium text-slate-500">Tên phòng ban</th>
                <th className="text-left px-4 py-3 font-medium text-slate-500">Mã</th>
                <th className="text-left px-4 py-3 font-medium text-slate-500">Trưởng phòng</th>
                <th className="text-left px-4 py-3 font-medium text-slate-500">Nhân viên</th>
                {isAdmin && <th className="text-right px-4 py-3 font-medium text-slate-500">Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {departments.map((dept) => (
                <tr key={dept.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors last:border-0">
                  <td className="px-4 py-3 font-medium text-slate-800">{dept.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{dept.code}</td>
                  <td className="px-4 py-3 text-slate-600">{managerByDept[dept.id] ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {employeeCountByDept[dept.id] ?? 0}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => openEdit(dept)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-blue-600 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(dept.id)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-lg font-semibold text-slate-800">
                {modal.mode === "create" ? "Thêm phòng ban" : "Chỉnh sửa phòng ban"}
              </h2>
              <button onClick={closeModal} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Tên phòng ban</label>
                <input
                  name="name"
                  type="text"
                  defaultValue={modal.dept?.name ?? ""}
                  required
                  placeholder="VD: Phòng Kỹ thuật"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Mã phòng ban</label>
                <input
                  name="code"
                  type="text"
                  defaultValue={modal.dept?.code ?? ""}
                  required
                  placeholder="VD: IT, HR, ACCT"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  style={{ textTransform: "uppercase" }}
                />
              </div>
              {error && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">{error}</p>
              )}
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 border border-slate-300 text-slate-700 text-sm font-medium px-4 py-2 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className={cn(
                    "flex-1 bg-blue-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors",
                    isPending ? "opacity-60 cursor-not-allowed" : "hover:bg-blue-700"
                  )}
                >
                  {isPending ? "Đang lưu..." : modal.mode === "create" ? "Thêm" : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
