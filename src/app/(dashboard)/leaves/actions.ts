"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function createLeave(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Unauthorized" }

  const { data: employee } = await supabase
    .from("employees")
    .select("id")
    .eq("user_id", user.id)
    .single()

  if (!employee) return { error: "Employee not found" }

  const { error } = await supabase.from("leave_requests").insert({
    employee_id: employee.id,
    leave_type: formData.get("leave_type") as string,
    start_date: formData.get("start_date") as string,
    end_date: formData.get("end_date") as string,
    reason: formData.get("reason") as string,
    status: "pending",
  })

  if (error) return { error: error.message }

  revalidatePath("/leaves")
  return { success: true }
}

export async function approveLeave(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Unauthorized" }

  const { error } = await supabase
    .from("leave_requests")
    .update({
      status: "approved",
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", id)

  if (error) return { error: error.message }

  revalidatePath("/leaves")
  return { success: true }
}

export async function rejectLeave(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Unauthorized" }

  const { error } = await supabase
    .from("leave_requests")
    .update({
      status: "rejected",
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", id)

  if (error) return { error: error.message }

  revalidatePath("/leaves")
  return { success: true }
}
