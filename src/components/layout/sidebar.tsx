"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  Building2,
  LayoutDashboard,
  Clock,
  CalendarDays,
  FileText,
  Building,
  Users,
  Timer,
  BarChart3,
  LogOut,
  CalendarCheck2,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"

const navItems = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Tổng quan" },
  { href: "/attendance", icon: Clock, label: "Chấm công" },
  { href: "/attendance/board", icon: CalendarDays, label: "Bảng công" },
  { href: "/leaves", icon: FileText, label: "Đơn từ" },
  { href: "/departments", icon: Building, label: "Phòng ban" },
  { href: "/employees", icon: Users, label: "Nhân sự" },
  { href: "/shifts", icon: Timer, label: "Ca làm việc" },
  { href: "/reports", icon: BarChart3, label: "Báo cáo" },
  { href: "/events", icon: CalendarCheck2, label: "Sự kiện" },
]

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/login")
  }

  return (
    <aside className="w-64 shrink-0 h-screen bg-white border-r border-slate-200 flex flex-col sticky top-0">
      <div className="px-6 py-5 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-bold text-slate-800 leading-tight">Chấm Công</p>
            <p className="text-xs text-slate-500">Hệ thống quản lý</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map(({ href, icon: Icon, label }) => {
          const isActive = pathname === href || (href !== "/dashboard" && pathname.startsWith(href))
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-50 text-blue-600"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-800"
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {label}
            </Link>
          )
        })}
      </nav>

      <div className="px-3 py-4 border-t border-slate-200">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-colors w-full"
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          Đăng xuất
        </button>
      </div>
    </aside>
  )
}
