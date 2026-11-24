import uuid
from datetime import datetime, date
from sqlalchemy import (
    Column,
    String,
    Integer,
    Boolean,
    Float,
    Date,
    DateTime,
    ForeignKey,
    JSON,
    UniqueConstraint,
    Index
)
from sqlalchemy.orm import relationship
from .database import Base

def generate_uuid() -> str:
    return str(uuid.uuid4())

# 1. College Tenant Root
class College(Base):
    __tablename__ = "colleges"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    code = Column(String(30), unique=True, nullable=False, index=True)  # e.g., "CUR", "IITB"
    name = Column(String(200), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    departments = relationship("Department", back_populates="college", cascade="all, delete-orphan")
    users = relationship("User", back_populates="college", cascade="all, delete-orphan")
    students = relationship("Student", back_populates="college", cascade="all, delete-orphan")


# 2. Department / Branch
class Department(Base):
    __tablename__ = "departments"

    id = Column(Integer, primary_key=True, autoincrement=True)
    college_id = Column(String(36), ForeignKey("colleges.id", ondelete="CASCADE"), nullable=False)
    code = Column(String(20), nullable=False)  # e.g., "CSE", "ECE"
    name = Column(String(150), nullable=False)

    college = relationship("College", back_populates="departments")
    class_sections = relationship("ClassSection", back_populates="department", cascade="all, delete-orphan")
    subjects = relationship("Subject", back_populates="department", cascade="all, delete-orphan")

    __table_args__ = (
        UniqueConstraint("college_id", "code", name="uq_department_college_code"),
    )


# 3. User (HOD, Faculty, Student, Admin)
class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    college_id = Column(String(36), ForeignKey("colleges.id", ondelete="CASCADE"), nullable=False)
    email = Column(String(150), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(120), nullable=False)
    role = Column(String(20), nullable=False, default="FACULTY")  # 'HOD', 'FACULTY', 'STUDENT', 'ADMIN'
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    college = relationship("College", back_populates="users")
    allocations = relationship("FacultyAllocation", back_populates="faculty")


# 4. Class Section (Semester + Branch + Section)
class ClassSection(Base):
    __tablename__ = "class_sections"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    college_id = Column(String(36), ForeignKey("colleges.id", ondelete="CASCADE"), nullable=False)
    department_id = Column(Integer, ForeignKey("departments.id", ondelete="CASCADE"), nullable=False)
    semester = Column(Integer, nullable=False)  # 1 to 8
    section_name = Column(String(10), default="A", nullable=False)  # "A", "B", "None"
    academic_year = Column(String(20), nullable=False)  # e.g., "2026-2027"
    is_active = Column(Boolean, default=True)  # True = current running semester; False = past history
    created_at = Column(DateTime, default=datetime.utcnow)

    department = relationship("Department", back_populates="class_sections")
    enrollments = relationship("SectionEnrollment", back_populates="class_section", cascade="all, delete-orphan")
    allocations = relationship("FacultyAllocation", back_populates="class_section", cascade="all, delete-orphan")

    __table_args__ = (
        UniqueConstraint("department_id", "semester", "section_name", "academic_year", name="uq_class_section_period"),
    )


# 5. Student Model
class Student(Base):
    __tablename__ = "students"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    college_id = Column(String(36), ForeignKey("colleges.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    roll_number = Column(String(50), nullable=True, index=True)
    registration_number = Column(String(60), nullable=True, index=True)
    full_name = Column(String(120), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    college = relationship("College", back_populates="students")
    enrollments = relationship("SectionEnrollment", back_populates="student", cascade="all, delete-orphan")
    embeddings = relationship("StudentFaceEmbedding", back_populates="student", cascade="all, delete-orphan")
    records = relationship("AttendanceRecord", back_populates="student", cascade="all, delete-orphan")

    __table_args__ = (
        UniqueConstraint("college_id", "registration_number", name="uq_student_college_reg"),
        UniqueConstraint("college_id", "roll_number", name="uq_student_college_roll"),
    )


# Section Enrollment: Connects students to ClassSection (allows student progression from Sem 3 -> Sem 4)
class SectionEnrollment(Base):
    __tablename__ = "section_enrollments"

    id = Column(Integer, primary_key=True, autoincrement=True)
    class_section_id = Column(String(36), ForeignKey("class_sections.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(String(36), ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    enrolled_at = Column(DateTime, default=datetime.utcnow)

    class_section = relationship("ClassSection", back_populates="enrollments")
    student = relationship("Student", back_populates="enrollments")

    __table_args__ = (
        UniqueConstraint("class_section_id", "student_id", name="uq_section_student"),
        Index("idx_sec_enroll_class", "class_section_id"),
    )


# Multi-Face Embeddings per Student (1:N)
class StudentFaceEmbedding(Base):
    __tablename__ = "student_face_embeddings"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    student_id = Column(String(36), ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    photo_path = Column(String(255), nullable=False)
    embedding = Column(JSON, nullable=False)  # 128D list of floats [0.12, -0.44, ...]
    model_version = Column(String(50), default="sface_2021dec")
    created_at = Column(DateTime, default=datetime.utcnow)

    student = relationship("Student", back_populates="embeddings")


# 6. Subject (Preserves Historic Integrity across Curriculum / Scheme changes)
class Subject(Base):
    __tablename__ = "subjects"

    id = Column(Integer, primary_key=True, autoincrement=True)
    college_id = Column(String(36), ForeignKey("colleges.id", ondelete="CASCADE"), nullable=False)
    department_id = Column(Integer, ForeignKey("departments.id", ondelete="CASCADE"), nullable=False)
    code = Column(String(30), nullable=False)               # e.g., "CS301"
    name = Column(String(150), nullable=False)              # e.g., "Data Structures"
    scheme_version = Column(String(50), nullable=False)     # e.g., "2022_REGULATION", "2026_NEP"
    credits = Column(Integer, default=3)

    department = relationship("Department", back_populates="subjects")
    allocations = relationship("FacultyAllocation", back_populates="subject")

    __table_args__ = (
        UniqueConstraint("college_id", "department_id", "code", "scheme_version", name="uq_subject_scheme"),
    )


# 7. Faculty Allocation (Assigns Faculty + Subject + ClassSection)
class FacultyAllocation(Base):
    __tablename__ = "faculty_allocations"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    faculty_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    subject_id = Column(Integer, ForeignKey("subjects.id", ondelete="RESTRICT"), nullable=False)
    class_section_id = Column(String(36), ForeignKey("class_sections.id", ondelete="CASCADE"), nullable=False)
    is_active = Column(Boolean, default=True)

    faculty = relationship("User", back_populates="allocations")
    subject = relationship("Subject", back_populates="allocations")
    class_section = relationship("ClassSection", back_populates="allocations")
    sessions = relationship("AttendanceSession", back_populates="allocation", cascade="all, delete-orphan")

    __table_args__ = (
        UniqueConstraint("faculty_id", "subject_id", "class_section_id", name="uq_faculty_alloc"),
    )


# 8. Attendance Session (Supports flexible time, double class per day, attendance weight)
class AttendanceSession(Base):
    __tablename__ = "attendance_sessions"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    allocation_id = Column(String(36), ForeignKey("faculty_allocations.id", ondelete="RESTRICT"), nullable=False)
    session_date = Column(Date, default=date.today, nullable=False, index=True)
    marked_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # Weight: 1 for regular lecture, 2 for 2-hour lab / double class
    attendance_weight = Column(Integer, default=1, nullable=False)
    # Session sequence on same day: 1 for first lecture, 2 for second lecture
    session_number_of_day = Column(Integer, default=1, nullable=False)
    
    status = Column(String(20), default="PROVISIONAL", nullable=False)  # 'PROCESSING', 'PROVISIONAL', 'CONFIRMED'
    verified_by = Column(String(36), ForeignKey("users.id"), nullable=True)
    verified_at = Column(DateTime, nullable=True)

    allocation = relationship("FacultyAllocation", back_populates="sessions")
    photos = relationship("SessionPhoto", back_populates="session", cascade="all, delete-orphan")
    records = relationship("AttendanceRecord", back_populates="session", cascade="all, delete-orphan")


# Stores multiple classroom photos per session
class SessionPhoto(Base):
    __tablename__ = "session_photos"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    session_id = Column(String(36), ForeignKey("attendance_sessions.id", ondelete="CASCADE"), nullable=False)
    photo_order = Column(Integer, default=1, nullable=False)
    raw_image_path = Column(String(255), nullable=False)
    annotated_image_path = Column(String(255), nullable=True)
    faces_detected = Column(Integer, default=0)
    uploaded_at = Column(DateTime, default=datetime.utcnow)

    session = relationship("AttendanceSession", back_populates="photos")


# 9. Attendance Record (Per Student per Session)
class AttendanceRecord(Base):
    __tablename__ = "attendance_records"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    session_id = Column(String(36), ForeignKey("attendance_sessions.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(String(36), ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    
    status = Column(String(20), nullable=False)  # 'PRESENT', 'ABSENT', 'REVIEW'
    evidence_count = Column(Integer, default=0)  # Number of classroom photos student appeared in
    max_confidence = Column(Float, nullable=True)  # Highest SFace cosine match score
    is_manually_edited = Column(Boolean, default=False)

    session = relationship("AttendanceSession", back_populates="records")
    student = relationship("Student", back_populates="records")

    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_session_student_rec"),
        Index("idx_records_student_status", "student_id", "status"),
    )
