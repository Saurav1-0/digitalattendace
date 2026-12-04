export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ||
  (typeof window !== "undefined"
    ? `${window.location.protocol}//${window.location.hostname}:8000/api`
    : "http://127.0.0.1:8000/api");

export function getMediaUrl(path?: string | null): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("blob:") || path.startsWith("data:")) {
    return path;
  }
  const backend = API_BASE.replace(/\/api\/?$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  if (cleanPath.startsWith("/static/")) {
    return `${backend}${cleanPath}`;
  }
  return `${backend}/static${cleanPath}`;
}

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
  department_id?: number;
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
  department_id?: number | null;
  is_active?: boolean;
}

export interface StudentInRoster {
  student_id: string;
  roll_number?: string | null;
  registration_number?: string | null;
  full_name: string;
  is_active?: boolean;
  class_section_id?: string | null;
  section_name?: string;
  has_registered_faces: boolean;
  face_count: number;
  photo_url?: string | null;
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

export interface SessionRecordDetail {
  id: string;
  student_id: string;
  student_name: string;
  roll_number?: string | null;
  registration_number?: string | null;
  status: "PRESENT" | "ABSENT";
  evidence_count: number;
  max_confidence?: number | null;
  is_manually_edited: boolean;
}

export interface SessionPhotoItem {
  id: string;
  photo_order: number;
  raw_image_path: string;
  annotated_image_path?: string | null;
  faces_detected: number;
}

export interface SessionHistoryItem {
  session_id: string;
  session_date: string;
  attendance_weight: number;
  session_number_of_day: number;
  status: string;
  verified_at?: string | null;
  present_count: number;
  absent_count: number;
  total_enrolled: number;
  photos?: SessionPhotoItem[];
  records: SessionRecordDetail[];
}

export interface StudentAttendanceStat {
  student_id: string;
  roll_number?: string | null;
  registration_number?: string | null;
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

export interface StudentSessionLog {
  session_id: string;
  date: string;
  subject_code: string;
  subject_name: string;
  faculty_name: string;
  session_number: number;
  attendance_weight: number;
  status: string;
}

export interface StudentReport {
  student_id: string;
  roll_number?: string | null;
  registration_number?: string | null;
  full_name: string;
  college_name?: string | null;
  department_name?: string | null;
  section_name?: string | null;
  subjects: StudentSubjectSummary[];
  overall_percentage: number;
  total_attended?: number;
  total_conducted?: number;
  photo_url?: string | null;
  recent_sessions?: StudentSessionLog[];
}

export interface SubjectOverviewStat {
  subject_id: number;
  subject_code: string;
  subject_name: string;
  faculty_name: string;
  total_sessions: number;
  total_conducted_weight: number;
  average_attendance: number;
}

export interface StudentOverviewStat {
  student_id: string;
  roll_number?: string | null;
  registration_number?: string | null;
  full_name: string;
  overall_percentage: number;
  total_attended: number;
  total_conducted: number;
  is_defaulter: boolean;
  subject_percentages: Record<string, number>;
  subject_attended?: Record<string, number>;
}

export interface SectionOverviewReport {
  class_section_id: string;
  section_name: string;
  department_name: string;
  college_name: string;
  total_students: number;
  total_sessions_conducted: number;
  overall_attendance_average: number;
  eligible_count: number;
  defaulter_count: number;
  subjects: SubjectOverviewStat[];
  students: StudentOverviewStat[];
  daily_trends: { date: string; present_pct: number; sessions_count: number }[];
  distribution: {
    gte_85: number;
    gte_75_lt_85: number;
    gte_60_lt_75: number;
    lt_60: number;
  };
}

// ----------------- API Methods -----------------

export async function fetchColleges(): Promise<College[]> {
  const res = await fetch(`${API_BASE}/academic/colleges`);
  if (!res.ok) throw new Error("Failed to fetch colleges");
  return res.json();
}

export async function fetchClassSections(collegeId?: string): Promise<ClassSection[]> {
  const url = collegeId
    ? `${API_BASE}/academic/class-sections?college_id=${encodeURIComponent(collegeId)}`
    : `${API_BASE}/academic/class-sections`;
  const res = await fetch(url);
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

export async function checkSessionDuplicate(
  allocationId: string,
  sessionDate?: string
): Promise<SessionCheckResult> {
  const res = await fetch(`${API_BASE}/sessions/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      allocation_id: allocationId,
      ...(sessionDate ? { session_date: sessionDate } : {}),
    }),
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

export async function deleteAttendanceSession(
  sessionId: string
): Promise<{ message: string; session_id: string }> {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to delete attendance session" }));
    throw new Error(err.detail || "Failed to delete attendance session");
  }
  return res.json();
}

export async function fetchSessionDates(allocationId: string): Promise<string[]> {
  const res = await fetch(`${API_BASE}/sessions/dates?allocation_id=${allocationId}`);
  if (!res.ok) throw new Error("Failed to fetch session dates");
  return res.json();
}

export async function fetchSessionHistory(
  allocationId: string,
  sessionDate?: string
): Promise<SessionHistoryItem[]> {
  const url = sessionDate
    ? `${API_BASE}/sessions/history?allocation_id=${allocationId}&session_date=${sessionDate}`
    : `${API_BASE}/sessions/history?allocation_id=${allocationId}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch session history");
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

export async function fetchSectionOverviewReport(
  classSectionId: string
): Promise<SectionOverviewReport> {
  const res = await fetch(`${API_BASE}/reports/section/${classSectionId}/overview`);
  if (!res.ok) throw new Error("Failed to load section overview report");
  return res.json();
}

export async function registerNewStudent(data: {
  college_id: string;
  roll_number?: string | null;
  registration_number?: string | null;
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

export async function fetchDepartments(collegeId?: string): Promise<Department[]> {
  const url = collegeId
    ? `${API_BASE}/academic/departments?college_id=${encodeURIComponent(collegeId)}`
    : `${API_BASE}/academic/departments`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch departments");
  return res.json();
}

export async function fetchSubjects(collegeId?: string): Promise<Subject[]> {
  const url = collegeId
    ? `${API_BASE}/academic/subjects?college_id=${encodeURIComponent(collegeId)}`
    : `${API_BASE}/academic/subjects`;
  const res = await fetch(url);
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

export async function fetchFacultyList(collegeId?: string): Promise<FacultyUser[]> {
  const url = collegeId
    ? `${API_BASE}/academic/faculty?college_id=${encodeURIComponent(collegeId)}`
    : `${API_BASE}/academic/faculty`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch faculty list");
  return res.json();
}

export async function createFacultyMember(data: {
  college_id?: string;
  email: string;
  full_name: string;
  role?: string;
  department_id?: number | null;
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

export async function fetchAllAllocations(collegeId?: string): Promise<FacultyAllocation[]> {
  const url = collegeId
    ? `${API_BASE}/academic/allocations?college_id=${encodeURIComponent(collegeId)}`
    : `${API_BASE}/academic/allocations`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch allocations");
  return res.json();
}

// --- Department CRUD ---
export async function createDepartment(data: {
  college_id?: string;
  code: string;
  name: string;
}): Promise<Department> {
  const res = await fetch(`${API_BASE}/academic/departments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to create department" }));
    throw new Error(err.detail || "Failed to create department");
  }
  return res.json();
}

export async function updateDepartment(
  deptId: number,
  data: { code?: string; name?: string }
): Promise<Department> {
  const res = await fetch(`${API_BASE}/academic/departments/${deptId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to update department" }));
    throw new Error(err.detail || "Failed to update department");
  }
  return res.json();
}

export async function deleteDepartment(deptId: number): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/academic/departments/${deptId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to delete department" }));
    throw new Error(err.detail || "Failed to delete department");
  }
  return res.json();
}

// --- Class Section CRUD ---
export async function createClassSection(data: {
  college_id?: string;
  department_id: number;
  semester: number;
  section_name: string;
  academic_year: string;
}): Promise<ClassSection> {
  const res = await fetch(`${API_BASE}/academic/class-sections`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to create class section" }));
    throw new Error(err.detail || "Failed to create class section");
  }
  return res.json();
}

export async function updateClassSection(
  sectionId: string,
  data: {
    department_id?: number;
    semester?: number;
    section_name?: string;
    academic_year?: string;
    is_active?: boolean;
  }
): Promise<ClassSection> {
  const res = await fetch(`${API_BASE}/academic/class-sections/${sectionId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to update class section" }));
    throw new Error(err.detail || "Failed to update class section");
  }
  return res.json();
}

export async function deleteClassSection(sectionId: string): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/academic/class-sections/${sectionId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to delete class section" }));
    throw new Error(err.detail || "Failed to delete class section");
  }
  return res.json();
}

// --- Subject CRUD Updates ---
export async function updateSubject(
  subjectId: number,
  data: {
    department_id?: number;
    code?: string;
    name?: string;
    scheme_version?: string;
    credits?: number;
  }
): Promise<Subject> {
  const res = await fetch(`${API_BASE}/academic/subjects/${subjectId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to update subject" }));
    throw new Error(err.detail || "Failed to update subject");
  }
  return res.json();
}

export async function deleteSubject(subjectId: number): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/academic/subjects/${subjectId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to delete subject" }));
    throw new Error(err.detail || "Failed to delete subject");
  }
  return res.json();
}

// --- Faculty CRUD Updates ---
export async function updateFacultyMember(
  facultyId: string,
  data: {
    full_name?: string;
    email?: string;
    role?: string;
    department_id?: number | null;
    is_active?: boolean;
  }
): Promise<FacultyUser> {
  const res = await fetch(`${API_BASE}/academic/faculty/${facultyId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to update faculty member" }));
    throw new Error(err.detail || "Failed to update faculty member");
  }
  return res.json();
}

export async function deleteFacultyMember(facultyId: string): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/academic/faculty/${facultyId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to delete faculty member" }));
    throw new Error(err.detail || "Failed to delete faculty member");
  }
  return res.json();
}

export async function deleteAllocation(allocationId: string): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/academic/allocations/${allocationId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to remove allocation" }));
    throw new Error(err.detail || "Failed to remove allocation");
  }
  return res.json();
}

// --- Student CRUD Updates ---
export async function fetchAllStudents(
  collegeId?: string,
  classSectionId?: string,
  searchQuery?: string
): Promise<StudentInRoster[]> {
  const params = new URLSearchParams();
  if (collegeId) params.append("college_id", collegeId);
  if (classSectionId) params.append("class_section_id", classSectionId);
  if (searchQuery) params.append("q", searchQuery);

  const res = await fetch(`${API_BASE}/students?${params.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch students");
  return res.json();
}

export async function updateStudent(
  studentId: string,
  data: {
    roll_number?: string | null;
    registration_number?: string | null;
    full_name?: string;
    class_section_id?: string;
    is_active?: boolean;
  }
): Promise<{ message: string; student_id: string }> {
  const res = await fetch(`${API_BASE}/students/${studentId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to update student" }));
    throw new Error(err.detail || "Failed to update student");
  }
  return res.json();
}

export async function deleteStudent(studentId: string): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/students/${studentId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to delete student" }));
    throw new Error(err.detail || "Failed to delete student");
  }
  return res.json();
}

export async function fetchStudentFaces(
  studentId: string
): Promise<{ id: string; photo_path: string; created_at: string }[]> {
  const res = await fetch(`${API_BASE}/students/${studentId}/faces`);
  if (!res.ok) throw new Error("Failed to fetch student face portraits");
  return res.json();
}

export async function deleteStudentFace(embeddingId: string): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/students/faces/${embeddingId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to delete face portrait" }));
    throw new Error(err.detail || "Failed to delete face portrait");
  }
  return res.json();
}

export async function replaceStudentFace(
  embeddingId: string,
  file: File
): Promise<{ message: string; embedding_id: string; photo_path: string }> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_BASE}/students/faces/${embeddingId}`, {
    method: "PUT",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to replace face portrait" }));
    throw new Error(err.detail || "Failed to replace face portrait");
  }
  return res.json();
}
