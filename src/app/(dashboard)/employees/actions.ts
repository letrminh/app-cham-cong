"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { UserRole } from "@/types"

export async function createEmployee(formData: FormData) {
  const supabase = await createClient()

  const data = {
    employee_code: formData.get("employee_code") as string,
    full_name: formData.get("full_name") as string,
    email: formData.get("email") as string,
    phone: (formData.get("phone") as string) || null,
    department_id: formData.get("department_id") as string,
    role: formData.get("role") as UserRole,
    shift_id: (formData.get("shift_id") as string) || null,
    date_of_birth: (formData.get("date_of_birth") as string) || null,
    gender: (formData.get("gender") as string) || null,
    address: (formData.get("address") as string) || null,
    level: (formData.get("level") as string) || null,
    is_active: true,
  }

  const { error } = await supabase.from("employees").insert(data)
  if (error) throw new Error(error.message)

  revalidatePath("/employees")
}

export async function updateEmployee(id: string, formData: FormData) {
  const supabase = await createClient()

  const data = {
    employee_code: formData.get("employee_code") as string,
    full_name: formData.get("full_name") as string,
    email: formData.get("email") as string,
    phone: (formData.get("phone") as string) || null,
    department_id: formData.get("department_id") as string,
    role: formData.get("role") as UserRole,
    shift_id: (formData.get("shift_id") as string) || null,
    date_of_birth: (formData.get("date_of_birth") as string) || null,
    gender: (formData.get("gender") as string) || null,
    address: (formData.get("address") as string) || null,
    level: (formData.get("level") as string) || null,
  }

  const { error } = await supabase.from("employees").update(data).eq("id", id)
  if (error) throw new Error(error.message)

  revalidatePath("/employees")
}

export async function toggleActive(id: string, isActive: boolean) {
  const supabase = await createClient()

  const { error } = await supabase
    .from("employees")
    .update({ is_active: isActive })
    .eq("id", id)

  if (error) throw new Error(error.message)

  revalidatePath("/employees")
}

export async function importEmployees(
  rows: Array<{
    employee_code: string
    full_name: string
    email: string
    department_id: string
    role: UserRole
  }>
) {
  const supabase = await createClient()

  const inserts = rows.map((row) => ({
    ...row,
    is_active: true,
    phone: null,
    shift_id: null,
  }))

  const { error } = await supabase.from("employees").insert(inserts)
  if (error) throw new Error(error.message)

  revalidatePath("/employees")
}
