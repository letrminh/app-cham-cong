import { createClient } from "@/lib/supabase/server"
import { Department, Employee } from "@/types"
import DepartmentsClient from "./departments-client"

export default async function DepartmentsPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  // Check admin via user_metadata (works before employees table exists)
  // Falls back to employees table role once schema is applied
  const metaRole = user?.user_metadata?.role as string | undefined
  let isAdmin = metaRole === "admin"

  const [deptResult, empResult] = await Promise.all([
    supabase.from("departments").select("*").order("name"),
    supabase.from("employees").select("id, full_name, department_id, role, user_id").eq("is_active", true),
  ])

  const departments = deptResult.data ?? []
  const employees = empResult.data ?? []

  // Also check employees table role if available
  if (!isAdmin && user) {
    const me = employees.find((e: Employee) => e.user_id === user.id)
    if (me?.role === "admin") isAdmin = true
  }

  const employeeCountByDept: Record<string, number> = {}
  const managerByDept: Record<string, string> = {}

  for (const emp of employees) {
    if (emp.department_id) {
      employeeCountByDept[emp.department_id] = (employeeCountByDept[emp.department_id] ?? 0) + 1
    }
  }

  const managerIds = departments.map((d: Department) => d.manager_id).filter(Boolean) as string[]
  if (managerIds.length > 0) {
    const { data: managers } = await supabase
      .from("employees")
      .select("id, full_name")
      .in("id", managerIds)
    for (const m of (managers ?? [])) {
      const dept = departments.find((d: Department) => d.manager_id === m.id)
      if (dept) managerByDept[dept.id] = m.full_name
    }
  }

  return (
    <DepartmentsClient
      departments={departments ?? []}
      employeeCountByDept={employeeCountByDept}
      managerByDept={managerByDept}
      isAdmin={isAdmin}
    />
  )
}
