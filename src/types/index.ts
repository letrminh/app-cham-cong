export type UserRole = "admin" | "manager" | "employee"

export interface Department {
  id: string
  name: string
  code: string
  manager_id: string | null
  created_at: string
}

export interface Employee {
  id: string
  user_id: string
  employee_code: string
  full_name: string
  email: string
  phone: string | null
  department_id: string
  role: UserRole
  shift_id: string | null
  avatar_url: string | null
  is_active: boolean
  date_of_birth: string | null
  gender: "male" | "female" | "other" | null
  address: string | null
  level: string | null
  created_at: string
}

export interface Shift {
  id: string
  name: string
  check_in_time: string   // HH:mm
  check_out_time: string  // HH:mm
  late_threshold_minutes: number
  created_at: string
}

export interface AttendanceRecord {
  id: string
  employee_id: string
  date: string            // YYYY-MM-DD
  check_in_at: string | null
  check_out_at: string | null
  status: "present" | "absent" | "late" | "half_day" | "leave"
  note: string | null
  location_lat: number | null
  location_lng: number | null
  created_at: string
}

export interface LeaveRequest {
  id: string
  employee_id: string
  leave_type: "annual" | "sick" | "compensatory" | "unpaid" | "other"
  start_date: string
  end_date: string
  reason: string
  status: "pending" | "approved" | "rejected"
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
}

export interface Event {
  id: string
  title: string
  description: string | null
  category: "conference" | "training" | "team_building" | "seminar" | "volunteer" | "other"
  location: string | null
  start_at: string
  end_at: string
  is_mandatory: boolean
  qr_token: string
  created_by: string
  created_at: string
}

export interface EventParticipant {
  id: string
  event_id: string
  employee_id: string
  rsvp_status: "pending" | "confirmed" | "declined"
  attendance_status: "present" | "absent" | "late" | "early_leave" | "excused" | null
  check_in_at: string | null
  location_lat: number | null
  location_lng: number | null
  note: string | null
}
