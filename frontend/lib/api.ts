export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api";

export interface College {
  id: string;
  code: string;
  name: string;
  is_active: boolean;
}

export interface ClassSection {
  id: string;
  college_id: string;
  department_id: number;
  semester: number;
  section_name: string;
  academic_year: string;
  is_active: boolean;
}

export interface FacultyAllocation {
  allocation_id: string;
  faculty_id?: string;
  faculty_name?: string;
  subject_code: string;
  subject_name: string;
  class_section_id: string;
  semester: number;
  section_name: string;
  academic_year: string;
}

export interface Department {
  id: number;
  college_id: string;
  code: string;
  name: string;
}

export interface Subject {
  id: number;
  code: string;
  name: string;
  scheme_version: string;
  credits: number;
}

export interface FacultyUser {
  id: string;
  full_name: string;
  email: string;
  role: string;
}

export interface StudentInRoster {
  student_id: string;
  roll_number: string;
  registration_number: string;
  full_name: string;
  has_registered_faces: boolean;
  face_count: number;
}

export interface SessionCheckResult {
  already_taken_today: boolean;
  count_today: number;
  next_session_number: number;
  warning_message: string | null;
}

export interface AttendanceRecordOut {
  id: string;
  student_id: string;
  student_roll: string;
  student_name: string;
  status: "PRESENT" | "ABSENT" | "REVIEW";
  evidence_count: number;
  max_confidence: number | null;
  is_manually_edited: boolean;
}

export interface SessionSummaryResponse {
  session_id: string;
  session_date: string;
  attendance_weight: number;
  session_number_of_day: number;
  status: string;
  total_enrolled: number;
  present_count: number;
  review_count: number;
  absent_count: number;
  photos_count: number;
  records: AttendanceRecordOut[];
}

export interface StudentAttendanceStat {
  student_id: string;
  roll_number: string;
  registration_number: string;
  full_name: string;
  classes_attended: number;
  total_classes_conducted: number;
  attendance_percentage: number;
}

export interface ClassSubjectReport {
  class_section_id: string;
  subject_code: string;
  subject_name: string;
  total_sessions: number;
  students: StudentAttendanceStat[];
}

export interface StudentSubjectSummary {
  subject_code: string;
  subject_name: string;
  classes_attended: number;
  total_classes_conducted: number;
  attendance_percentage: number;
}

export interface StudentReport {
  student_id: string;
  roll_number: string;
  registration_number: string;
  full_name: string;
  subjects: StudentSubjectSummary[];
  overall_percentage: number;
}

// ----------------- API Methods -----------------

export async function fetchColleges(): Promise<College[]> {
  const res = await fetch(`${API_BASE}/academic/colleges`);
  if (!res.ok) throw new Error("Failed to fetch colleges");
  return res.json();
}

export async function fetchClassSections(collegeId: string): Promise<ClassSection[]> {
  const res = await fetch(`${API_BASE}/academic/class-sections?college_id=${collegeId}`);
  if (!res.ok) throw new Error("Failed to fetch class sections");
  return res.json();
}

export async function fetchFacultyActiveClasses(facultyId: string): Promise<FacultyAllocation[]> {
  const res = await fetch(`${API_BASE}/academic/allocations/faculty/${facultyId}`);
  if (!res.ok) throw new Error("Failed to fetch faculty classes");
  return res.json();
}

export async function fetchSectionStudents(sectionId: string): Promise<StudentInRoster[]> {
  const res = await fetch(`${API_BASE}/students/section/${sectionId}`);
  if (!res.ok) throw new Error("Failed to fetch section students");
  return res.json();
}

export async function checkSessionDuplicate(allocationId: string): Promise<SessionCheckResult> {
  const res = await fetch(`${API_BASE}/sessions/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ allocation_id: allocationId }),
  });
  if (!res.ok) throw new Error("Failed to check duplicate session");
  return res.json();
}

export async function processAttendanceSession(formData: FormData): Promise<SessionSummaryResponse> {
  const res = await fetch(`${API_BASE}/sessions/process`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to process photos" }));
    throw new Error(err.detail || "Error processing classroom photos");
  }
  return res.json();
}

export async function confirmAttendanceSession(
  sessionId: string,
  facultyId: string,
  records: { student_id: string; status: string }[]
): Promise<{ message: string; session_id: string; status: string }> {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      faculty_id: facultyId,
      records: records,
    }),
  });
  if (!res.ok) throw new Error("Failed to confirm attendance session");
  return res.json();
}

export async function fetchClassSubjectReport(
  classSectionId: string,
  subjectId: number
): Promise<ClassSubjectReport> {
  const res = await fetch(`${API_BASE}/reports/class-section/${classSectionId}/subject/${subjectId}`);
  if (!res.ok) throw new Error("Failed to load class subject report");
  return res.json();
}

export async function fetchStudentReport(registrationNumber: string): Promise<StudentReport> {
  const res = await fetch(`${API_BASE}/reports/student/registration/${registrationNumber}`);
  if (!res.ok) {
    if (res.status === 404) throw new Error("Student not found");
    throw new Error("Failed to fetch student report");
  }
  return res.json();
}

export async function registerNewStudent(data: {
  college_id: string;
  roll_number: string;
  registration_number: string;
  full_name: string;
  class_section_id?: string;
}) {
  const res = await fetch(`${API_BASE}/students`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Registration failed" }));
    throw new Error(err.detail || "Registration failed");
  }
  return res.json();
}

export async function addStudentFacePortrait(studentId: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_BASE}/students/${studentId}/add-face`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Face registration failed" }));
    throw new Error(err.detail || "Face registration failed");
  }
  return res.json();
}

export async function fetchDepartments(collegeId: string = "CUR"): Promise<Department[]> {
  const res = await fetch(`${API_BASE}/academic/departments?college_id=${collegeId}`);
  if (!res.ok) throw new Error("Failed to fetch departments");
  return res.json();
}

export async function fetchSubjects(collegeId: string = "CUR"): Promise<Subject[]> {
  const res = await fetch(`${API_BASE}/academic/subjects?college_id=${collegeId}`);
  if (!res.ok) throw new Error("Failed to fetch subjects");
  return res.json();
}

export async function createSubject(data: {
  college_id: string;
  department_id: number;
  code: string;
  name: string;
  scheme_version: string;
  credits: number;
}): Promise<Subject> {
  const res = await fetch(`${API_BASE}/academic/subjects`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to create subject" }));
    throw new Error(err.detail || "Failed to create subject");
  }
  return res.json();
}

export async function fetchFacultyList(collegeId: string = "CUR"): Promise<FacultyUser[]> {
  const res = await fetch(`${API_BASE}/academic/faculty?college_id=${collegeId}`);
  if (!res.ok) throw new Error("Failed to fetch faculty list");
  return res.json();
}

export async function createFacultyMember(data: {
  college_id: string;
  email: string;
  full_name: string;
  role?: string;
}): Promise<FacultyUser> {
  const res = await fetch(`${API_BASE}/academic/faculty`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to create faculty member" }));
    throw new Error(err.detail || "Failed to create faculty member");
  }
  return res.json();
}

export async function createFacultyAllocation(data: {
  faculty_id: string;
  subject_id: number;
  class_section_id: string;
}): Promise<FacultyAllocation> {
  const res = await fetch(`${API_BASE}/academic/allocations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to allocate faculty" }));
    throw new Error(err.detail || "Failed to allocate faculty");
  }
  return res.json();
}

export async function fetchAllAllocations(): Promise<FacultyAllocation[]> {
  const res = await fetch(`${API_BASE}/academic/allocations`);
  if (!res.ok) throw new Error("Failed to fetch allocations");
  return res.json();
}
