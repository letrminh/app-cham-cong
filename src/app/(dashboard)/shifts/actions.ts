"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function createShift(formData: FormData) {
  const supabase = await createClient()
  await supabase.from("shifts").insert({
    name: formData.get("name") as string,
    check_in_time: formData.get("check_in_time") as string,
    check_out_time: formData.get("check_out_time") as string,
    late_threshold_minutes: Number(formData.get("late_threshold_minutes")),
  })
  revalidatePath("/shifts")
}

export async function updateShift(id: string, formData: FormData) {
  const supabase = await createClient()
  await supabase.from("shifts").update({
    name: formData.get("name") as string,
    check_in_time: formData.get("check_in_time") as string,
    check_out_time: formData.get("check_out_time") as string,
    late_threshold_minutes: Number(formData.get("late_threshold_minutes")),
  }).eq("id", id)
  revalidatePath("/shifts")
}

export async function deleteShift(id: string) {
  const supabase = await createClient()
  await supabase.from("shifts").delete().eq("id", id)
  revalidatePath("/shifts")
}

export async function assignShiftToDepartment(departmentId: string, shiftId: string) {
  const supabase = await createClient()
  await supabase.from("employees").update({ shift_id: shiftId }).eq("department_id", departmentId)
  revalidatePath("/shifts")
}
