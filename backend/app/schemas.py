from typing import List, Optional
from datetime import datetime, date
from pydantic import BaseModel, Field, model_validator

# ----------------- College & Dept -----------------
class CollegeBase(BaseModel):
    code: str
    name: str

class CollegeCreate(CollegeBase):
    pass

class CollegeResponse(CollegeBase):
    id: str
    is_active: bool
    created_at: datetime
    class Config:
        from_attributes = True

class DepartmentBase(BaseModel):
    code: str
    name: str

class DepartmentCreate(DepartmentBase):
    college_id: str

class DepartmentUpdate(BaseModel):
    code: Optional[str] = None
    name: Optional[str] = None

class DepartmentResponse(DepartmentBase):
    id: int
    college_id: str
    class Config:
        from_attributes = True

# ----------------- Class Section -----------------
class ClassSectionCreate(BaseModel):
    college_id: str
    department_id: int
    semester: int = Field(..., ge=1, le=8)
    section_name: str = "A"
    academic_year: str = "2026-2027"

class ClassSectionUpdate(BaseModel):
    department_id: Optional[int] = None
    semester: Optional[int] = Field(None, ge=1, le=8)
    section_name: Optional[str] = None
    academic_year: Optional[str] = None
    is_active: Optional[bool] = None

class ClassSectionResponse(BaseModel):
    id: str
    college_id: str
    department_id: int
    semester: int
    section_name: str
    academic_year: str
    is_active: bool
    class Config:
        from_attributes = True

# ----------------- Student & Enrollment -----------------
class StudentCreate(BaseModel):
    college_id: str
    roll_number: Optional[str] = None
    registration_number: Optional[str] = None
    full_name: str
    class_section_id: Optional[str] = None

    @model_validator(mode="after")
    def validate_identifiers(self):
        roll = (self.roll_number or "").strip()
        reg = (self.registration_number or "").strip()
        if not roll and not reg:
            raise ValueError("At least one of Registration Number or Roll Number is mandatory.")
        return self

class StudentUpdate(BaseModel):
    roll_number: Optional[str] = None
    registration_number: Optional[str] = None
    full_name: Optional[str] = None
    class_section_id: Optional[str] = None
    is_active: Optional[bool] = None

class StudentResponse(BaseModel):
    id: str
    college_id: str
    roll_number: Optional[str] = None
    registration_number: Optional[str] = None
    full_name: str
    is_active: bool
    created_at: datetime
    class Config:
        from_attributes = True

# ----------------- Subject & Allocation -----------------
class SubjectCreate(BaseModel):
    college_id: str
    department_id: int
    code: str
    name: str
    scheme_version: str = "2026_NEP"
    credits: int = 3

class SubjectUpdate(BaseModel):
    department_id: Optional[int] = None
    code: Optional[str] = None
    name: Optional[str] = None
    scheme_version: Optional[str] = None
    credits: Optional[int] = None

class SubjectResponse(BaseModel):
    id: int
    department_id: int
    code: str
    name: str
    scheme_version: str
    credits: int
    class Config:
        from_attributes = True

class FacultyAllocationCreate(BaseModel):
    faculty_id: str
    subject_id: int
    class_section_id: str

class FacultyCreate(BaseModel):
    college_id: str = "CUR"
    email: str
    full_name: str
    role: str = "FACULTY"
    department_id: Optional[int] = None

class FacultyUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    department_id: Optional[int] = None
    is_active: Optional[bool] = None

class FacultyAllocationResponse(BaseModel):
    id: str
    faculty_id: str
    subject_id: int
    class_section_id: str
    is_active: bool
    class Config:
        from_attributes = True

# ----------------- Attendance Session & Warnings -----------------
class SessionCheckRequest(BaseModel):
    allocation_id: str
    session_date: Optional[date] = None

class SessionCheckResponse(BaseModel):
    already_taken_today: bool
    count_today: int
    next_session_number: int
    warning_message: Optional[str] = None

class SessionCreate(BaseModel):
    allocation_id: str
    attendance_weight: int = 1
    session_number_of_day: int = 1

class AttendanceRecordOut(BaseModel):
    id: str
    student_id: str
    student_roll: Optional[str] = None
    student_name: str
    status: str
    evidence_count: int
    max_confidence: Optional[float] = None
    is_manually_edited: bool
    class Config:
        from_attributes = True

class SessionSummaryResponse(BaseModel):
    session_id: str
    session_date: date
    attendance_weight: int
    session_number_of_day: int
    status: str
    total_enrolled: int
    present_count: int
    review_count: int
    absent_count: int
    photos_count: int
    records: List[AttendanceRecordOut]

class ManualRecordUpdate(BaseModel):
    student_id: str
    status: str = Field(..., pattern="^(PRESENT|ABSENT)$")

class SessionRecordDetail(BaseModel):
    id: str
    student_id: str
    student_name: str
    roll_number: Optional[str] = None
    registration_number: Optional[str] = None
    status: str
    evidence_count: int
    max_confidence: Optional[float] = None
    is_manually_edited: bool
    class Config:
        from_attributes = True

class SessionPhotoResponse(BaseModel):
    id: str
    photo_order: int
    raw_image_path: str
    annotated_image_path: Optional[str] = None
    faces_detected: int
    class Config:
        from_attributes = True

class SessionHistoryItem(BaseModel):
    session_id: str
    session_date: date
    attendance_weight: int
    session_number_of_day: int
    status: str
    verified_at: Optional[datetime] = None
    present_count: int
    absent_count: int
    total_enrolled: int
    photos: List[SessionPhotoResponse] = []
    records: List[SessionRecordDetail]

class SessionConfirmRequest(BaseModel):
    faculty_id: str
    records: List[ManualRecordUpdate]

# ----------------- Statistics & Reports -----------------
class StudentAttendanceStat(BaseModel):
    student_id: str
    roll_number: Optional[str] = None
    registration_number: Optional[str] = None
    full_name: str
    classes_attended: int
    total_classes_conducted: int
    attendance_percentage: float

class ClassSubjectReportResponse(BaseModel):
    class_section_id: str
    subject_code: str
    subject_name: str
    total_sessions: int
    students: List[StudentAttendanceStat]

class StudentSubjectSummary(BaseModel):
    subject_code: str
    subject_name: str
    classes_attended: int
    total_classes_conducted: int
    attendance_percentage: float

class StudentSessionLog(BaseModel):
    session_id: str
    date: date
    subject_code: str
    subject_name: str
    faculty_name: str
    session_number: int
    attendance_weight: int
    status: str

class StudentReportResponse(BaseModel):
    student_id: str
    roll_number: Optional[str] = None
    registration_number: Optional[str] = None
    full_name: str
    college_name: Optional[str] = None
    department_name: Optional[str] = None
    section_name: Optional[str] = None
    subjects: List[StudentSubjectSummary]
    overall_percentage: float
    total_attended: int = 0
    total_conducted: int = 0
    photo_url: Optional[str] = None
    recent_sessions: List[StudentSessionLog] = []

class SubjectOverviewStat(BaseModel):
    subject_id: int
    subject_code: str
    subject_name: str
    faculty_name: str
    total_sessions: int
    total_conducted_weight: int
    average_attendance: float

class StudentOverviewStat(BaseModel):
    student_id: str
    roll_number: Optional[str] = None
    registration_number: Optional[str] = None
    full_name: str
    overall_percentage: float
    total_attended: int
    total_conducted: int
    is_defaulter: bool
    subject_percentages: dict
    subject_attended: dict = {}

class SectionOverviewReportResponse(BaseModel):
    class_section_id: str
    section_name: str
    department_name: str
    college_name: str
    total_students: int
    total_sessions_conducted: int
    overall_attendance_average: float
    eligible_count: int
    defaulter_count: int
    subjects: List[SubjectOverviewStat]
    students: List[StudentOverviewStat]
    daily_trends: List[dict]
    distribution: dict
