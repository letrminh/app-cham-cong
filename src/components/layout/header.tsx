"use client"

import { usePathname } from "next/navigation"
import { Bell } from "lucide-react"

const pageTitles: Record<string, string> = {
  "/dashboard": "Tổng quan",
  "/attendance": "Chấm công",
  "/attendance/board": "Bảng công",
  "/leaves": "Đơn từ",
  "/departments": "Phòng ban",
  "/employees": "Nhân sự",
  "/shifts": "Ca làm việc",
  "/reports": "Báo cáo",
}

function getTitle(pathname: string): string {
  if (pageTitles[pathname]) return pageTitles[pathname]
  for (const [key, value] of Object.entries(pageTitles)) {
    if (pathname.startsWith(key) && key !== "/dashboard") return value
  }
  return "Tổng quan"
}

export default function Header({ userEmail }: { userEmail: string }) {
  const pathname = usePathname()
  const title = getTitle(pathname)
  const initial = userEmail ? userEmail[0].toUpperCase() : "U"

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between flex-shrink-0">
      <h1 className="text-lg font-semibold text-slate-800">{title}</h1>
      <div className="flex items-center gap-4">
        <button className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 transition-colors">
          <Bell className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-semibold">
            {initial}
          </div>
          <span className="text-sm text-slate-600 hidden sm:block">{userEmail}</span>
        </div>
      </div>
    </header>
  )
}
