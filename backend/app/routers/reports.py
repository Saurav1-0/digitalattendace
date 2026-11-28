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

    enr = student.enrollments[0] if student.enrollments else None
    col_name = student.college.name if student.college else "College"
    sec_name = f"Sem {enr.class_section.semester} - {enr.class_section.section_name}" if enr and enr.class_section else None
    dept_name = enr.class_section.department.name if enr and enr.class_section and enr.class_section.department else None

    # Date-wise attendance session logs
    recent_sessions = []
    sorted_records = sorted(records, key=lambda r: (r.session.session_date, r.session.session_number_of_day), reverse=True)
    for rec in sorted_records:
        sess = rec.session
        alloc = sess.allocation
        recent_sessions.append(schemas.StudentSessionLog(
            session_id=sess.id,
            date=sess.session_date,
            subject_code=alloc.subject.code if alloc and alloc.subject else "—",
            subject_name=alloc.subject.name if alloc and alloc.subject else "—",
            faculty_name=alloc.faculty.full_name if alloc and alloc.faculty else "Faculty",
            session_number=sess.session_number_of_day,
            attendance_weight=sess.attendance_weight,
            status=rec.status
        ))

    return schemas.StudentReportResponse(
        student_id=student.id,
        roll_number=student.roll_number,
        registration_number=student.registration_number,
        full_name=student.full_name,
        college_name=col_name,
        department_name=dept_name,
        section_name=sec_name,
        subjects=subject_summaries,
        overall_percentage=overall_pct,
        total_attended=total_attended_overall,
        total_conducted=total_conducted_overall,
        photo_url=student.embeddings[0].photo_path if student.embeddings else None,
        recent_sessions=recent_sessions
    )


@router.get("/section/{class_section_id}/overview", response_model=schemas.SectionOverviewReportResponse)
def get_section_attendance_overview(
    class_section_id: str,
    db: Session = Depends(get_db)
):
    """
    Returns comprehensive multi-subject analytics, statistics, charts data,
    defaulters list (<75%), and ledger for the selected class section.
    """
    class_sec = db.query(models.ClassSection).filter(models.ClassSection.id == class_section_id).first()
    if not class_sec:
        raise HTTPException(status_code=404, detail="Class section not found.")

    dept_name = class_sec.department.name if class_sec.department else "Department"
    col_name = class_sec.department.college.name if class_sec.department and class_sec.department.college else "College"

    # All allocations in this section
    allocations = db.query(models.FacultyAllocation).filter(
        models.FacultyAllocation.class_section_id == class_section_id
    ).all()
    alloc_map = {a.id: a for a in allocations}

    # All CONFIRMED sessions in this section
    sessions = db.query(models.AttendanceSession).filter(
        models.AttendanceSession.allocation_id.in_(list(alloc_map.keys())),
        models.AttendanceSession.status == "CONFIRMED"
    ).all() if alloc_map else []

    total_sessions_count = len(sessions)
    session_map = {s.id: s for s in sessions}

    # All enrolled students
    enrollments = db.query(models.SectionEnrollment).filter(
        models.SectionEnrollment.class_section_id == class_section_id
    ).all()
    students_list = [e.student for e in enrollments if e.student]

    # Calculate subject-wise overview
    subject_sessions = {}
    for s in sessions:
        sub_id = alloc_map[s.allocation_id].subject_id
        if sub_id not in subject_sessions:
            subject_sessions[sub_id] = []
        subject_sessions[sub_id].append(s)

    subjects_overview = []
    for alloc in allocations:
        sub = alloc.subject
        if not sub:
            continue
        sub_sess = subject_sessions.get(sub.id, [])
        sub_weight = sum(s.attendance_weight for s in sub_sess)

        s_ids = [s.id for s in sub_sess]
        records = db.query(models.AttendanceRecord).filter(
            models.AttendanceRecord.session_id.in_(s_ids)
        ).all() if s_ids else []

        tot_possible = sub_weight * len(students_list)
        tot_present = sum(session_map[r.session_id].attendance_weight for r in records if r.status == "PRESENT")
        sub_avg = round((tot_present / tot_possible) * 100, 1) if tot_possible > 0 else 0.0

        subjects_overview.append(schemas.SubjectOverviewStat(
            subject_id=sub.id,
            subject_code=sub.code,
            subject_name=sub.name,
            faculty_name=alloc.faculty.full_name if alloc.faculty else "Faculty",
            total_sessions=len(sub_sess),
            total_conducted_weight=sub_weight,
            average_attendance=sub_avg
        ))

    # Calculate per-student stats
    student_overview_stats = []
    eligible_count = 0
    defaulter_count = 0
    bracket_gte_85 = 0
    bracket_75_85 = 0
    bracket_60_75 = 0
    bracket_lt_60 = 0

    all_sess_ids = list(session_map.keys())
    all_records = db.query(models.AttendanceRecord).filter(
        models.AttendanceRecord.session_id.in_(all_sess_ids)
    ).all() if all_sess_ids else []

    student_records_map = {}
    for r in all_records:
        if r.student_id not in student_records_map:
            student_records_map[r.student_id] = []
        student_records_map[r.student_id].append(r)

    total_section_conducted_weight = sum(s.attendance_weight for s in sessions)

    for st in students_list:
        st_recs = student_records_map.get(st.id, [])
        st_attended = sum(session_map[r.session_id].attendance_weight for r in st_recs if r.status == "PRESENT")
        st_pct = round((st_attended / total_section_conducted_weight) * 100, 1) if total_section_conducted_weight > 0 else 0.0

        is_defaulter = st_pct < 75.0
        if is_defaulter:
            defaulter_count += 1
        else:
            eligible_count += 1

        if st_pct >= 85.0:
            bracket_gte_85 += 1
        elif st_pct >= 75.0:
            bracket_75_85 += 1
        elif st_pct >= 60.0:
            bracket_60_75 += 1
        else:
            bracket_lt_60 += 1

        # Subject breakdown for this student
        st_sub_pcts = {}
        st_sub_attended = {}
        for alloc in allocations:
            sub = alloc.subject
            if not sub:
                continue
            sub_sess = subject_sessions.get(sub.id, [])
            sub_sess_ids = set(s.id for s in sub_sess)
            sub_conducted = sum(s.attendance_weight for s in sub_sess)
            sub_attended = sum(session_map[r.session_id].attendance_weight for r in st_recs if r.session_id in sub_sess_ids and r.status == "PRESENT")
            st_sub_pcts[str(sub.id)] = round((sub_attended / sub_conducted) * 100, 1) if sub_conducted > 0 else 0.0
            st_sub_attended[str(sub.id)] = sub_attended

        student_overview_stats.append(schemas.StudentOverviewStat(
            student_id=st.id,
            roll_number=st.roll_number,
            registration_number=st.registration_number,
            full_name=st.full_name,
            overall_percentage=st_pct,
            total_attended=st_attended,
            total_conducted=total_section_conducted_weight,
            is_defaulter=is_defaulter,
            subject_percentages=st_sub_pcts,
            subject_attended=st_sub_attended
        ))

    # Daily trends
    date_sessions = {}
    for s in sessions:
        d_str = s.session_date.isoformat()
        if d_str not in date_sessions:
            date_sessions[d_str] = []
        date_sessions[d_str].append(s)

    daily_trends = []
    for d_str in sorted(date_sessions.keys()):
        d_sess = date_sessions[d_str]
        d_ids = [s.id for s in d_sess]
        d_recs = [r for r in all_records if r.session_id in d_ids]
        d_possible = len(d_sess) * len(students_list)
        d_present = sum(1 for r in d_recs if r.status == "PRESENT")
        d_pct = round((d_present / d_possible) * 100, 1) if d_possible > 0 else 0.0
        daily_trends.append({
            "date": d_str,
            "present_pct": d_pct,
            "sessions_count": len(d_sess)
        })

    total_possible = total_section_conducted_weight * len(students_list)
    total_present_all = sum(st.total_attended for st in student_overview_stats)
    section_avg = round((total_present_all / total_possible) * 100, 1) if total_possible > 0 else 0.0

    return schemas.SectionOverviewReportResponse(
        class_section_id=class_section_id,
        section_name=f"Sem {class_sec.semester} - {class_sec.section_name}",
        department_name=dept_name,
        college_name=col_name,
        total_students=len(students_list),
        total_sessions_conducted=total_sessions_count,
        overall_attendance_average=section_avg,
        eligible_count=eligible_count,
        defaulter_count=defaulter_count,
        subjects=subjects_overview,
        students=student_overview_stats,
        daily_trends=daily_trends,
        distribution={
            "gte_85": bracket_gte_85,
            "gte_75_lt_85": bracket_75_85,
            "gte_60_lt_75": bracket_60_75,
            "lt_60": bracket_lt_60
        }
    )
