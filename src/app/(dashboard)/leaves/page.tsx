"use client"

import { useEffect, useState, useTransition } from "react"
import { createClient } from "@/lib/supabase/client"
import { LeaveRequest, Employee } from "@/types"
import { cn } from "@/lib/utils"
import { Plus, X, Check, XCircle } from "lucide-react"
import { createLeave, approveLeave, rejectLeave } from "./actions"

type LeaveWithEmployee = LeaveRequest & {
  employees?: { full_name: string; employee_code: string } | null
}

const LEAVE_TYPE_LABELS: Record<string, string> = {
  annual: "Nghỉ phép",
  sick: "Nghỉ bù",
  compensatory: "Đi muộn",
  unpaid: "Về sớm",
  other: "Khác",
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Từ chối",
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium",
        status === "pending" && "bg-yellow-100 text-yellow-800",
        status === "approved" && "bg-green-100 text-green-800",
        status === "rejected" && "bg-red-100 text-red-800"
      )}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("vi-VN")
}

export default function LeavesPage() {
  const [tab, setTab] = useState<"mine" | "pending">("mine")
  const [role, setRole] = useState<string>("employee")
  const [employeeId, setEmployeeId] = useState<string | null>(null)
  const [myLeaves, setMyLeaves] = useState<LeaveRequest[]>([])
  const [pendingLeaves, setPendingLeaves] = useState<LeaveWithEmployee[]>([])
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [isPending, startTransition] = useTransition()
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: emp } = await supabase
        .from("employees")
        .select("id, role, department_id")
        .eq("user_id", user.id)
        .single()

      if (!emp) return
      setRole(emp.role)
      setEmployeeId(emp.id)

      const { data: mine } = await supabase
        .from("leave_requests")
        .select("*")
        .eq("employee_id", emp.id)
        .order("created_at", { ascending: false })

      setMyLeaves(mine ?? [])

      if (emp.role === "admin" || emp.role === "manager") {
        const { data: pending } = await supabase
          .from("leave_requests")
          .select("*, employees(full_name, employee_code)")
          .eq("status", "pending")
          .order("created_at", { ascending: true })

        setPendingLeaves(pending ?? [])
      }

      setLoading(false)
    }
    load()
  }, [])

  async function handleCreate(formData: FormData) {
    setFormError(null)
    startTransition(async () => {
      const result = await createLeave(formData)
      if (result?.error) {
        setFormError(result.error)
        return
      }
      setShowForm(false)
      const supabase = createClient()
      if (!employeeId) return
      const { data } = await supabase
        .from("leave_requests")
        .select("*")
        .eq("employee_id", employeeId)
        .order("created_at", { ascending: false })
      setMyLeaves(data ?? [])
    })
  }

  async function handleApprove(id: string) {
    startTransition(async () => {
      await approveLeave(id)
      setPendingLeaves((prev) => prev.filter((l) => l.id !== id))
    })
  }

  async function handleReject(id: string) {
    startTransition(async () => {
      await rejectLeave(id)
      setPendingLeaves((prev) => prev.filter((l) => l.id !== id))
    })
  }

  const isManagerOrAdmin = role === "admin" || role === "manager"

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">Quản lý đơn nghỉ phép</h1>
        <p className="text-sm text-gray-500 mt-1">Xem và quản lý các đơn xin nghỉ phép</p>
      </div>

      <div className="flex items-center gap-1 border-b border-gray-200 mb-6">
        <button
          onClick={() => setTab("mine")}
          className={cn(
            "px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors",
            tab === "mine"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          )}
        >
          Đơn của tôi
        </button>
        {isManagerOrAdmin && (
          <button
            onClick={() => setTab("pending")}
            className={cn(
              "px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors flex items-center gap-2",
              tab === "pending"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            )}
          >
            Chờ duyệt
            {pendingLeaves.length > 0 && (
              <span className="bg-yellow-100 text-yellow-800 text-xs font-medium px-2 py-0.5 rounded-full">
                {pendingLeaves.length}
              </span>
            )}
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40 text-gray-400 text-sm">Đang tải...</div>
      ) : (
        <>
          {tab === "mine" && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  onClick={() => setShowForm((v) => !v)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Plus size={16} />
                  Tạo đơn
                </button>
              </div>

              {showForm && (
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-sm font-semibold text-gray-800">Tạo đơn xin nghỉ</h2>
                    <button
                      onClick={() => { setShowForm(false); setFormError(null) }}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <form action={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-gray-600 mb-1">Loại đơn</label>
                      <select
                        name="leave_type"
                        required
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">-- Chọn loại đơn --</option>
                        <option value="annual">Nghỉ phép</option>
                        <option value="sick">Nghỉ bù</option>
                        <option value="compensatory">Đi muộn</option>
                        <option value="unpaid">Về sớm</option>
                        <option value="other">Khác</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Từ ngày</label>
                      <input
                        type="date"
                        name="start_date"
                        required
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Đến ngày</label>
                      <input
                        type="date"
                        name="end_date"
                        required
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-gray-600 mb-1">Lý do</label>
                      <textarea
                        name="reason"
                        required
                        rows={3}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                        placeholder="Nhập lý do xin nghỉ..."
                      />
                    </div>
                    {formError && (
                      <p className="sm:col-span-2 text-xs text-red-600">{formError}</p>
                    )}
                    <div className="sm:col-span-2 flex justify-end">
                      <button
                        type="submit"
                        disabled={isPending}
                        className="px-5 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                      >
                        {isPending ? "Đang gửi..." : "Gửi đơn"}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-gray-200">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Loại</th>
                      <th className="px-4 py-3 text-left font-medium">Từ ngày</th>
                      <th className="px-4 py-3 text-left font-medium">Đến ngày</th>
                      <th className="px-4 py-3 text-left font-medium">Lý do</th>
                      <th className="px-4 py-3 text-left font-medium">Trạng thái</th>
                      <th className="px-4 py-3 text-left font-medium">Ngày tạo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {myLeaves.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-gray-400">
                          Chưa có đơn nào
                        </td>
                      </tr>
                    ) : (
                      myLeaves.map((leave) => (
                        <tr key={leave.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3 font-medium text-gray-700">
                            {LEAVE_TYPE_LABELS[leave.leave_type] ?? leave.leave_type}
                          </td>
                          <td className="px-4 py-3 text-gray-600 tabular-nums">{formatDate(leave.start_date)}</td>
                          <td className="px-4 py-3 text-gray-600 tabular-nums">{formatDate(leave.end_date)}</td>
                          <td className="px-4 py-3 text-gray-600 max-w-xs truncate">{leave.reason}</td>
                          <td className="px-4 py-3">
                            <StatusBadge status={leave.status} />
                          </td>
                          <td className="px-4 py-3 text-gray-500 tabular-nums">{formatDate(leave.created_at)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "pending" && isManagerOrAdmin && (
            <div className="overflow-x-auto rounded-xl border border-gray-200">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">Nhân viên</th>
                    <th className="px-4 py-3 text-left font-medium">Loại</th>
                    <th className="px-4 py-3 text-left font-medium">Từ ngày</th>
                    <th className="px-4 py-3 text-left font-medium">Đến ngày</th>
                    <th className="px-4 py-3 text-left font-medium">Lý do</th>
                    <th className="px-4 py-3 text-left font-medium">Ngày tạo</th>
                    <th className="px-4 py-3 text-left font-medium">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {pendingLeaves.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-gray-400">
                        Không có đơn nào chờ duyệt
                      </td>
                    </tr>
                  ) : (
                    pendingLeaves.map((leave) => (
                      <tr key={leave.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-medium text-gray-800">{leave.employees?.full_name ?? "—"}</div>
                          <div className="text-xs text-gray-400">{leave.employees?.employee_code}</div>
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {LEAVE_TYPE_LABELS[leave.leave_type] ?? leave.leave_type}
                        </td>
                        <td className="px-4 py-3 text-gray-600 tabular-nums">{formatDate(leave.start_date)}</td>
                        <td className="px-4 py-3 text-gray-600 tabular-nums">{formatDate(leave.end_date)}</td>
                        <td className="px-4 py-3 text-gray-600 max-w-xs truncate">{leave.reason}</td>
                        <td className="px-4 py-3 text-gray-500 tabular-nums">{formatDate(leave.created_at)}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleApprove(leave.id)}
                              disabled={isPending}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-50 text-green-700 text-xs font-medium rounded-lg hover:bg-green-100 disabled:opacity-50 transition-colors border border-green-200"
                            >
                              <Check size={13} />
                              Duyệt
                            </button>
                            <button
                              onClick={() => handleReject(leave.id)}
                              disabled={isPending}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-700 text-xs font-medium rounded-lg hover:bg-red-100 disabled:opacity-50 transition-colors border border-red-200"
                            >
                              <XCircle size={13} />
                              Từ chối
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
