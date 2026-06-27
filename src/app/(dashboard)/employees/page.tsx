"use client"

import { useEffect, useState, useRef, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Employee, Department, Shift } from "@/types"
import { cn } from "@/lib/utils"
import {
  Search,
  Upload,
  UserPlus,
  ChevronLeft,
  ChevronRight,
  Pencil,
  X,
  Check,
  AlertCircle,
} from "lucide-react"
import { createEmployee, updateEmployee, toggleActive, importEmployees } from "./actions"

const PAGE_SIZE = 20

const ROLE_LABELS: Record<string, string> = {
  admin: "Quản trị",
  manager: "Quản lý",
  employee: "Nhân viên",
}

const ROLE_COLORS: Record<string, string> = {
  admin: "bg-purple-100 text-purple-700",
  manager: "bg-blue-100 text-blue-700",
  employee: "bg-slate-100 text-slate-600",
}

type DrawerMode = "create" | "edit"

interface DrawerState {
  open: boolean
  mode: DrawerMode
  employee: Employee | null
}

interface ImportRow {
  employee_code: string
  full_name: string
  email: string
  department_id: string
  role: string
}

export default function EmployeesPage() {
  const supabase = createClient()

  const [employees, setEmployees] = useState<Employee[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [shifts, setShifts] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)

  const [search, setSearch] = useState("")
  const [deptFilter, setDeptFilter] = useState("")

  const [drawer, setDrawer] = useState<DrawerState>({ open: false, mode: "create", employee: null })
  const [formLoading, setFormLoading] = useState(false)
  const [formError, setFormError] = useState("")

  const [showImport, setShowImport] = useState(false)
  const [importRows, setImportRows] = useState<ImportRow[]>([])
  const [importLoading, setImportLoading] = useState(false)
  const [importError, setImportError] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [togglingId, setTogglingId] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    const from = (page - 1) * PAGE_SIZE
    const to = from + PAGE_SIZE - 1

    let query = supabase
      .from("employees")
      .select("*", { count: "exact" })
      .range(from, to)
      .order("created_at", { ascending: false })

    if (search.trim()) {
      query = query.or(
        `full_name.ilike.%${search.trim()}%,employee_code.ilike.%${search.trim()}%,email.ilike.%${search.trim()}%`
      )
    }
    if (deptFilter) {
      query = query.eq("department_id", deptFilter)
    }

    const { data, count, error } = await query
    if (!error) {
      setEmployees(data ?? [])
      setTotal(count ?? 0)
    }
    setLoading(false)
  }, [page, search, deptFilter])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    const fetchMeta = async () => {
      const [{ data: depts }, { data: shiftData }] = await Promise.all([
        supabase.from("departments").select("*").order("name"),
        supabase.from("shifts").select("*").order("name"),
      ])
      setDepartments(depts ?? [])
      setShifts(shiftData ?? [])
    }
    fetchMeta()
  }, [])

  useEffect(() => {
    setPage(1)
  }, [search, deptFilter])

  function getDeptName(id: string) {
    return departments.find((d) => d.id === id)?.name ?? "—"
  }

  function getShiftName(id: string | null) {
    if (!id) return "—"
    return shifts.find((s) => s.id === id)?.name ?? "—"
  }

  function openCreate() {
    setDrawer({ open: true, mode: "create", employee: null })
    setFormError("")
  }

  function openEdit(emp: Employee) {
    setDrawer({ open: true, mode: "edit", employee: emp })
    setFormError("")
  }

  function closeDrawer() {
    setDrawer((d) => ({ ...d, open: false }))
  }

  async function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setFormLoading(true)
    setFormError("")
    const fd = new FormData(e.currentTarget)
    try {
      if (drawer.mode === "create") {
        await createEmployee(fd)
      } else if (drawer.employee) {
        await updateEmployee(drawer.employee.id, fd)
      }
      closeDrawer()
      fetchData()
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Đã xảy ra lỗi")
    } finally {
      setFormLoading(false)
    }
  }

  async function handleToggle(emp: Employee) {
    setTogglingId(emp.id)
    try {
      await toggleActive(emp.id, !emp.is_active)
      fetchData()
    } finally {
      setTogglingId(null)
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setImportError("")
    const reader = new FileReader()
    reader.onload = () => {
      setImportRows([])
      setImportError("Tính năng đang phát triển — cần thư viện xlsx để phân tích file .xlsx. Vui lòng liên hệ kỹ thuật để tích hợp.")
    }
    reader.readAsArrayBuffer(file)
  }

  async function handleImportConfirm() {
    if (!importRows.length) return
    setImportLoading(true)
    setImportError("")
    try {
      await importEmployees(
        importRows.map((r) => ({
          employee_code: r.employee_code,
          full_name: r.full_name,
          email: r.email,
          department_id: r.department_id,
          role: r.role as "admin" | "manager" | "employee",
        }))
      )
      setShowImport(false)
      setImportRows([])
      fetchData()
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : "Lỗi import")
    } finally {
      setImportLoading(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Nhân viên</h1>
            <p className="text-sm text-slate-500 mt-0.5">{total} nhân viên trong hệ thống</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setShowImport(true); setImportRows([]); setImportError("") }}
              className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <Upload size={15} />
              Import Excel
            </button>
            <button
              onClick={openCreate}
              className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
            >
              <UserPlus size={15} />
              Thêm nhân viên
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-5">
          <div className="relative flex-1 max-w-sm">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm theo tên, mã, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700"
          >
            <option value="">Tất cả phòng ban</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="text-left px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Mã NV</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Họ tên</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Email</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Phòng ban</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Chức vụ</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Cấp bậc</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Ca làm việc</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Trạng thái</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-500 whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-slate-50">
                      {Array.from({ length: 9 }).map((_, j) => (
                        <td key={j} className="px-4 py-3">
                          <div className="h-4 bg-slate-100 rounded animate-pulse" style={{ width: j === 1 ? "120px" : "80px" }} />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : employees.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-400">
                      Không tìm thấy nhân viên nào
                    </td>
                  </tr>
                ) : (
                  employees.map((emp) => (
                    <tr key={emp.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">{emp.employee_code}</td>
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">{emp.full_name}</td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{emp.email}</td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{getDeptName(emp.department_id)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={cn("inline-flex items-center px-2 py-0.5 rounded text-xs font-medium", ROLE_COLORS[emp.role] ?? ROLE_COLORS.employee)}>
                          {ROLE_LABELS[emp.role] ?? emp.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{emp.level ?? "—"}</td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{getShiftName(emp.shift_id)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <button
                          onClick={() => handleToggle(emp)}
                          disabled={togglingId === emp.id}
                          className={cn(
                            "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium transition-colors",
                            emp.is_active
                              ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                              : "bg-slate-100 text-slate-500 hover:bg-slate-200",
                            togglingId === emp.id && "opacity-50 cursor-not-allowed"
                          )}
                        >
                          {emp.is_active ? "Hoạt động" : "Tạm dừng"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => openEdit(emp)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <Pencil size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
            <span className="text-xs text-slate-500">
              Trang {page} / {totalPages} — {total} bản ghi
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {drawer.open && (
        <div className="fixed inset-0 z-40 flex">
          <div className="flex-1 bg-black/30" onClick={closeDrawer} />
          <div className="w-full max-w-md bg-white shadow-xl flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                {drawer.mode === "create" ? "Thêm nhân viên" : "Chỉnh sửa nhân viên"}
              </h2>
              <button onClick={closeDrawer} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {formError && (
                <div className="flex items-start gap-2 px-3 py-2.5 bg-red-50 border border-red-100 rounded-lg text-sm text-red-700">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  {formError}
                </div>
              )}
              <Field label="Mã nhân viên" name="employee_code" required defaultValue={drawer.employee?.employee_code} />
              <Field label="Họ và tên" name="full_name" required defaultValue={drawer.employee?.full_name} />
              <Field label="Email" name="email" type="email" required defaultValue={drawer.employee?.email} />
              <Field label="Số điện thoại" name="phone" defaultValue={drawer.employee?.phone ?? ""} />
              <Field label="Ngày sinh" name="date_of_birth" type="date" defaultValue={drawer.employee?.date_of_birth ?? ""} />
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Giới tính</label>
                <select
                  name="gender"
                  defaultValue={drawer.employee?.gender ?? ""}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Không xác định</option>
                  <option value="male">Nam</option>
                  <option value="female">Nữ</option>
                  <option value="other">Khác</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Địa chỉ</label>
                <textarea
                  name="address"
                  rows={2}
                  defaultValue={drawer.employee?.address ?? ""}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  placeholder="Địa chỉ thường trú..."
                />
              </div>
              <Field label="Cấp bậc" name="level" defaultValue={drawer.employee?.level ?? ""} />
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Phòng ban</label>
                <select
                  name="department_id"
                  required
                  defaultValue={drawer.employee?.department_id ?? ""}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Chọn phòng ban</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Chức vụ</label>
                <select
                  name="role"
                  required
                  defaultValue={drawer.employee?.role ?? "employee"}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="employee">Nhân viên</option>
                  <option value="manager">Quản lý</option>
                  <option value="admin">Quản trị</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Ca làm việc</label>
                <select
                  name="shift_id"
                  defaultValue={drawer.employee?.shift_id ?? ""}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Không có ca</option>
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="flex-1 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors"
                >
                  {formLoading ? "Đang lưu..." : drawer.mode === "create" ? "Tạo mới" : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showImport && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/30">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">Import từ Excel</h2>
              <button onClick={() => setShowImport(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              <div
                className="flex flex-col items-center justify-center gap-3 border-2 border-dashed border-slate-200 rounded-xl py-10 cursor-pointer hover:bg-slate-50 transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={24} className="text-slate-400" />
                <div className="text-center">
                  <p className="text-sm font-medium text-slate-700">Chọn file .xlsx để import</p>
                  <p className="text-xs text-slate-400 mt-0.5">Các cột: Mã NV, Họ tên, Email, Phòng ban, Chức vụ</p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>

              {importError && (
                <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-50 border border-amber-100 rounded-lg text-sm text-amber-700">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  {importError}
                </div>
              )}

              {importRows.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-2">{importRows.length} bản ghi sẵn sàng import</p>
                  <div className="overflow-x-auto rounded-lg border border-slate-100">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="text-left px-3 py-2 font-medium text-slate-500">Mã NV</th>
                          <th className="text-left px-3 py-2 font-medium text-slate-500">Họ tên</th>
                          <th className="text-left px-3 py-2 font-medium text-slate-500">Email</th>
                          <th className="text-left px-3 py-2 font-medium text-slate-500">Phòng ban</th>
                          <th className="text-left px-3 py-2 font-medium text-slate-500">Chức vụ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importRows.slice(0, 10).map((row, i) => (
                          <tr key={i} className="border-t border-slate-50">
                            <td className="px-3 py-2 font-mono">{row.employee_code}</td>
                            <td className="px-3 py-2">{row.full_name}</td>
                            <td className="px-3 py-2">{row.email}</td>
                            <td className="px-3 py-2">{row.department_id}</td>
                            <td className="px-3 py-2">{row.role}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            <div className="flex gap-2 px-6 py-4 border-t border-slate-100">
              <button
                onClick={() => setShowImport(false)}
                className="flex-1 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Hủy
              </button>
              <button
                onClick={handleImportConfirm}
                disabled={importRows.length === 0 || importLoading}
                className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Check size={14} />
                {importLoading ? "Đang import..." : `Import ${importRows.length} bản ghi`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Field({
  label,
  name,
  type = "text",
  required,
  defaultValue,
}: {
  label: string
  name: string
  type?: string
  required?: boolean
  defaultValue?: string
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-600 mb-1">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <input
        type={type}
        name={name}
        required={required}
        defaultValue={defaultValue ?? ""}
        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
      />
    </div>
  )
}
