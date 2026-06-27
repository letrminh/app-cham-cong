import { createClient } from "@/lib/supabase/server"
import { Department, Employee } from "@/types"
import EventForm from "../event-form"

export default async function NewEventPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  const { data: emp } = await supabase
    .from("employees")
    .select("id, role")
    .eq("user_id", user?.id ?? "")
    .maybeSingle()

  if (!emp || (emp.role !== "admin" && emp.role !== "manager")) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <p className="text-slate-500">Bạn không có quyền tạo sự kiện.</p>
      </div>
    )
  }

  const [deptResult, empResult] = await Promise.all([
    supabase.from("departments").select("id, name").order("name"),
    supabase.from("employees").select("id, full_name, department_id").eq("is_active", true).order("full_name"),
  ])

  return (
    <EventForm
      departments={(deptResult.data ?? []) as Pick<Department, "id" | "name">[]}
      employees={(empResult.data ?? []) as Pick<Employee, "id" | "full_name" | "department_id">[]}
    />
  )
}
