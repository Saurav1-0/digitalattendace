from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from ..database import get_db
from .. import models, schemas

router = APIRouter(prefix="/reports", tags=["Reports & Analytics"])

def resolve_college_id(db: Session, identifier: str) -> str:
    if identifier:
        col = db.query(models.College).filter(
            (models.College.id == identifier) | (models.College.code == identifier)
        ).first()
        if col:
            return col.id
    first_col = db.query(models.College).first()
    return first_col.id if first_col else identifier

@router.get("/class-section/{class_section_id}/subject/{subject_id}", response_model=schemas.ClassSubjectReportResponse)
def get_class_subject_attendance(
    class_section_id: str,
    subject_id: int,
    db: Session = Depends(get_db)
):
    """
    Returns the attendance ledger of all students in a class section for a particular subject.
    Accounts for attendance_weight (e.g. 2-hr sessions).
    """
    # 1. Fetch Subject & Class Section
    subject = db.query(models.Subject).filter(models.Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found.")

    allocation = db.query(models.FacultyAllocation).filter(
        models.FacultyAllocation.class_section_id == class_section_id,
        models.FacultyAllocation.subject_id == subject_id
    ).first()

    if not allocation:
        raise HTTPException(status_code=404, detail="No allocation found for this subject and class section.")

    # 2. Get all CONFIRMED sessions
    sessions = db.query(models.AttendanceSession).filter(
        models.AttendanceSession.allocation_id == allocation.id,
        models.AttendanceSession.status == "CONFIRMED"
    ).all()

    total_sessions_count = len(sessions)
    total_conducted_weight = sum(s.attendance_weight for s in sessions)

    session_ids = [s.id for s in sessions]
    session_weight_map = {s.id: s.attendance_weight for s in sessions}

    # 3. Get all enrolled students
    enrollments = db.query(models.SectionEnrollment).filter(
        models.SectionEnrollment.class_section_id == class_section_id
    ).all()

    student_stats = []

    for enr in enrollments:
        student = enr.student

        # Fetch records for this student in these sessions
        records = db.query(models.AttendanceRecord).filter(
            models.AttendanceRecord.student_id == student.id,
            models.AttendanceRecord.session_id.in_(session_ids)
        ).all() if session_ids else []

        attended_weight = 0
        for rec in records:
            if rec.status == "PRESENT":
                attended_weight += session_weight_map.get(rec.session_id, 1)

        pct = (
            round((attended_weight / total_conducted_weight) * 100, 2)
            if total_conducted_weight > 0
            else 0.0
        )

        student_stats.append(schemas.StudentAttendanceStat(
            student_id=student.id,
            roll_number=student.roll_number,
            registration_number=student.registration_number,
            full_name=student.full_name,
            classes_attended=attended_weight,
            total_classes_conducted=total_conducted_weight,
            attendance_percentage=pct
        ))

    return schemas.ClassSubjectReportResponse(
        class_section_id=class_section_id,
        subject_code=subject.code,
        subject_name=subject.name,
        total_sessions=total_sessions_count,
        students=student_stats
    )


@router.get("/student/registration/{reg_number}", response_model=schemas.StudentReportResponse)
def get_student_attendance_summary(
    reg_number: str,
    college_id: str = "CUR",
    db: Session = Depends(get_db)
):
    """
    Search student by registration number OR roll number within their college
    and return their full attendance ledger across all subjects and past semesters.
    """
    clean_identifier = reg_number.strip()
    resolved_cid = resolve_college_id(db, college_id)
    student = db.query(models.Student).filter(
        models.Student.college_id == resolved_cid,
        (models.Student.registration_number == clean_identifier) |
        (models.Student.roll_number == clean_identifier)
    ).first()

    if not student:
        raise HTTPException(status_code=404, detail=f"Student with identifier '{clean_identifier}' not found in this college.")

    # Fetch all confirmed attendance records for this student
    records = (
        db.query(models.AttendanceRecord)
        .join(models.AttendanceSession)
        .join(models.FacultyAllocation)
        .join(models.Subject)
        .filter(
            models.AttendanceRecord.student_id == student.id,
            models.AttendanceSession.status == "CONFIRMED"
        )
        .all()
    )

    # Group by subject
    subjects_map = {}
    total_attended_overall = 0
    total_conducted_overall = 0

    for rec in records:
        session = rec.session
        subject = session.allocation.subject
        weight = session.attendance_weight

        if subject.id not in subjects_map:
            subjects_map[subject.id] = {
                "code": subject.code,
                "name": subject.name,
                "attended": 0,
                "conducted": 0
            }

        subjects_map[subject.id]["conducted"] += weight
        total_conducted_overall += weight

        if rec.status == "PRESENT":
            subjects_map[subject.id]["attended"] += weight
            total_attended_overall += weight

    subject_summaries = []
    for s_info in subjects_map.values():
        pct = (
            round((s_info["attended"] / s_info["conducted"]) * 100, 2)
            if s_info["conducted"] > 0
            else 0.0
        )
        subject_summaries.append(schemas.StudentSubjectSummary(
            subject_code=s_info["code"],
            subject_name=s_info["name"],
            classes_attended=s_info["attended"],
            total_classes_conducted=s_info["conducted"],
            attendance_percentage=pct
        ))

    overall_pct = (
        round((total_attended_overall / total_conducted_overall) * 100, 2)
        if total_conducted_overall > 0
        else 0.0
    )

    return schemas.StudentReportResponse(
        student_id=student.id,
        roll_number=student.roll_number,
        registration_number=student.registration_number,
        full_name=student.full_name,
        subjects=subject_summaries,
        overall_percentage=overall_pct,
        photo_url=student.embeddings[0].photo_path if student.embeddings else None
    )
