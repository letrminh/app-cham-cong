import { createClient } from "@/lib/supabase/server"
import { Event, Department, Employee } from "@/types"
import { notFound } from "next/navigation"
import EventForm from "../../event-form"

export default async function EditEventPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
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
        <p className="text-slate-500">Bạn không có quyền chỉnh sửa sự kiện.</p>
      </div>
    )
  }

  const [eventResult, deptResult, empResult] = await Promise.all([
    supabase.from("events").select("*").eq("id", id).single(),
    supabase.from("departments").select("id, name").order("name"),
    supabase.from("employees").select("id, full_name, department_id").eq("is_active", true).order("full_name"),
  ])

  if (!eventResult.data) notFound()

  return (
    <EventForm
      event={eventResult.data as Event}
      departments={(deptResult.data ?? []) as Pick<Department, "id" | "name">[]}
      employees={(empResult.data ?? []) as Pick<Employee, "id" | "full_name" | "department_id">[]}
    />
  )
}
