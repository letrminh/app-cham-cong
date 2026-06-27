"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function createDepartment(formData: FormData) {
  const supabase = await createClient()
  const name = (formData.get("name") as string)?.trim()
  const code = (formData.get("code") as string)?.trim().toUpperCase()

  if (!name || !code) return { error: "Vui lòng nhập đầy đủ thông tin." }

  const { error } = await supabase.from("departments").insert({ name, code })
  if (error) return { error: error.message }

  revalidatePath("/departments")
  return { success: true }
}

export async function updateDepartment(id: string, formData: FormData) {
  const supabase = await createClient()
  const name = (formData.get("name") as string)?.trim()
  const code = (formData.get("code") as string)?.trim().toUpperCase()

  if (!name || !code) return { error: "Vui lòng nhập đầy đủ thông tin." }

  const { error } = await supabase.from("departments").update({ name, code }).eq("id", id)
  if (error) return { error: error.message }

  revalidatePath("/departments")
  return { success: true }
}

export async function deleteDepartment(id: string) {
  const supabase = await createClient()

  const { count } = await supabase
    .from("employees")
    .select("id", { count: "exact", head: true })
    .eq("department_id", id)

  if (count && count > 0) {
    return { error: "Không thể xóa phòng ban đang có nhân viên." }
  }

  const { error } = await supabase.from("departments").delete().eq("id", id)
  if (error) return { error: error.message }

  revalidatePath("/departments")
  return { success: true }
}
