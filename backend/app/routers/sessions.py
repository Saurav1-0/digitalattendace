from typing import List, Optional
from datetime import date
import shutil
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from ..config import settings
from ..database import get_db
from .. import models, schemas
from ..services.storage import storage_service
from ..services.vision import vision_service
from ..utils.time import now_ist, today_ist

router = APIRouter(prefix="/sessions", tags=["Attendance Sessions"])


def _format_ordinal(n: int) -> str:
    if 11 <= (n % 100) <= 13:
        return f"{n}th"
    suffix = {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return f"{n}{suffix}"


def _resequence_day_sessions(db: Session, allocation_id: str, target_date: date):
    """Keeps session_number_of_day contiguous (1, 2, 3...) ordered chronologically."""
    day_sessions = (
        db.query(models.AttendanceSession)
        .filter(
            models.AttendanceSession.allocation_id == allocation_id,
            models.AttendanceSession.session_date == target_date
        )
        .order_by(models.AttendanceSession.marked_at.asc())
        .all()
    )
    changed = False
    for idx, s in enumerate(day_sessions, start=1):
        if s.session_number_of_day != idx:
            s.session_number_of_day = idx
            changed = True
    if changed:
        db.commit()
    return day_sessions


@router.post("/check", response_model=schemas.SessionCheckResponse)
def check_session_duplicate(
    req: schemas.SessionCheckRequest,
    db: Session = Depends(get_db)
):
    """
    Checks if attendance has already been taken for this class today (IST).
    Returns a repeat-attendance notice (2nd, 3rd, etc.) so the frontend can alert the faculty.
    """
    target_date = req.session_date or today_ist()

    existing_sessions = _resequence_day_sessions(db, req.allocation_id, target_date)

    count = len(existing_sessions)
    if count > 0:
        next_num = count + 1
        return schemas.SessionCheckResponse(
            already_taken_today=True,
            count_today=count,
            next_session_number=next_num,
            warning_message=(
                f"Notice: Attendance has already been marked {count} time{'s' if count > 1 else ''} today. "
                f"Proceeding will record the {_format_ordinal(next_num)} session (Session #{next_num})."
            )
        )

    return schemas.SessionCheckResponse(
        already_taken_today=False,
        count_today=0,
        next_session_number=1,
        warning_message=None
    )


@router.post("/process", response_model=schemas.SessionSummaryResponse)
def create_and_process_session(
    allocation_id: str = Form(...),
    attendance_weight: int = Form(1),
    session_number_of_day: int = Form(1),
    session_date: Optional[str] = Form(None),
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db)
):
    """
    Creates an attendance session, processes classroom photos with YuNet + SFace,
    restricts matching ONLY to students enrolled in this section, and generates a
    PROVISIONAL roster for faculty review.
    """
    if not files:
        raise HTTPException(status_code=400, detail="At least one classroom photo must be uploaded.")

    # 1. Fetch allocation and class section
    allocation = db.query(models.FacultyAllocation).filter(
        models.FacultyAllocation.id == allocation_id
    ).first()
    if not allocation:
        raise HTTPException(status_code=404, detail="Faculty allocation not found.")

    class_section_id = allocation.class_section_id

    # 2. Fetch all enrolled students for this class section
    enrollments = (
        db.query(models.SectionEnrollment)
        .filter(models.SectionEnrollment.class_section_id == class_section_id)
        .all()
    )
    if not enrollments:
        raise HTTPException(status_code=400, detail="No students are enrolled in this class section.")

    # 3. Load embeddings ONLY for students in this class section
    # { student_id: [ [128 floats], [128 floats] ] }
    section_candidates = {}
    student_map = {}
    student_labels = {}

    for enr in enrollments:
        student = enr.student
        student_map[student.id] = student
        roll = (student.roll_number or student.registration_number or "").strip()
        name = (student.full_name or "").strip()
        if roll and name and roll.lower() != name.lower():
            short_name = name.split()[0] if len(name) > 12 else name
            student_labels[student.id] = f"{roll} {short_name}"
        else:
            student_labels[student.id] = roll or name or student.id[:8]
        embeddings = [emb.embedding for emb in student.embeddings if emb.embedding]
        if embeddings:
            section_candidates[student.id] = embeddings

    # 4. Create the AttendanceSession record in India Standard Time (IST)
    parsed_date = today_ist()
    if session_date:
        try:
            parsed_date = date.fromisoformat(session_date.strip())
        except ValueError:
            parsed_date = today_ist()

    existing_day_sessions = _resequence_day_sessions(db, allocation_id, parsed_date)
    actual_session_number = len(existing_day_sessions) + 1

    session = models.AttendanceSession(
        allocation_id=allocation_id,
        session_date=parsed_date,
        marked_at=now_ist(),
        attendance_weight=attendance_weight,
        session_number_of_day=actual_session_number,
        status="PROVISIONAL"
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    # 5. Save uploaded raw photos to storage (local cache + Firebase upload)
    photo_items = []
    for file in files:
        dest_path, stored_ref = storage_service.save_session_photo(session.id, file)
        photo_items.append((dest_path, stored_ref))

    # 6. Run Face Detection & Recognition restricted to this section
    ai_results = vision_service.process_session_photos(
        session_id=session.id,
        photo_items=photo_items,
        section_candidates=section_candidates,
        student_labels=student_labels
    )

    # 7. Record each photo in DB
    for order, p_res in enumerate(ai_results["photo_results"], start=1):
        db_photo = models.SessionPhoto(
            session_id=session.id,
            photo_order=order,
            raw_image_path=p_res["raw_path"],
            annotated_image_path=p_res["annotated_path"],
            faces_detected=p_res["faces_detected"]
        )
        db.add(db_photo)

    # 8. Create attendance records for all enrolled students
    evidence = ai_results["student_evidence"]
    max_conf = ai_results["student_max_confidence"]
    review_set = set(ai_results["review_students"])

    record_outputs = []
    present_count = 0
    review_count = 0
    absent_count = 0

    for student_id, student in student_map.items():
        ev_count = evidence.get(student_id, 0)
        confidence = max_conf.get(student_id)

        if ev_count > 0:
            rec_status = "PRESENT"
            present_count += 1
        elif student_id in review_set:
            rec_status = "REVIEW"
            review_count += 1
        else:
            rec_status = "ABSENT"
            absent_count += 1

        db_rec = models.AttendanceRecord(
            session_id=session.id,
            student_id=student_id,
            status=rec_status,
            evidence_count=ev_count,
            max_confidence=confidence,
            is_manually_edited=False
        )
        db.add(db_rec)
        db.flush()

        record_outputs.append(schemas.AttendanceRecordOut(
            id=db_rec.id,
            student_id=student.id,
            student_roll=student.roll_number or student.registration_number or "—",
            student_name=student.full_name,
            status=rec_status,
            evidence_count=ev_count,
            max_confidence=confidence,
            is_manually_edited=False
        ))

    db.commit()

    return schemas.SessionSummaryResponse(
        session_id=session.id,
        session_date=session.session_date,
        attendance_weight=session.attendance_weight,
        session_number_of_day=session.session_number_of_day,
        status=session.status,
        total_enrolled=len(student_map),
        present_count=present_count,
        review_count=review_count,
        absent_count=absent_count,
        photos_count=len(files),
        records=record_outputs
    )


@router.post("/{session_id}/confirm")
def confirm_session_attendance(
    session_id: str,
    req: schemas.SessionConfirmRequest,
    db: Session = Depends(get_db)
):
    """
    Called after faculty reviews the biometric detection results and manually changes any discrepancies.
    Marks the session CONFIRMED.
    """
    session = db.query(models.AttendanceSession).filter(
        models.AttendanceSession.id == session_id
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    # Update individual student records based on faculty manual verification
    for update in req.records:
        rec = db.query(models.AttendanceRecord).filter(
            models.AttendanceRecord.session_id == session_id,
            models.AttendanceRecord.student_id == update.student_id
        ).first()

        if rec:
            if rec.status != update.status:
                rec.is_manually_edited = True
            rec.status = update.status

    session.status = "CONFIRMED"
    session.verified_by = req.faculty_id
    session.verified_at = now_ist()

    db.commit()

    return {
        "message": "Attendance successfully confirmed and finalized.",
        "session_id": session_id,
        "status": session.status,
        "verified_at": session.verified_at
    }


@router.get("/dates", response_model=List[str])
def get_session_dates_for_allocation(
    allocation_id: str,
    db: Session = Depends(get_db)
):
    """
    Returns a distinct list of dates (YYYY-MM-DD) on which attendance was taken for this allocation.
    """
    rows = (
        db.query(models.AttendanceSession.session_date)
        .filter(models.AttendanceSession.allocation_id == allocation_id)
        .distinct()
        .order_by(models.AttendanceSession.session_date.desc())
        .all()
    )
    return [r[0].strftime("%Y-%m-%d") for r in rows if r[0]]


@router.get("/history", response_model=List[schemas.SessionHistoryItem])
def get_session_history(
    allocation_id: str,
    session_date: Optional[date] = None,
    db: Session = Depends(get_db)
):
    """
    Returns past attendance sessions and their student attendance records
    for a given faculty allocation, optionally filtered by session_date.
    """
    query = db.query(models.AttendanceSession).filter(
        models.AttendanceSession.allocation_id == allocation_id
    )
    if session_date:
        query = query.filter(models.AttendanceSession.session_date == session_date)

    sessions = query.order_by(
        models.AttendanceSession.session_date.desc(),
        models.AttendanceSession.session_number_of_day.asc()
    ).all()

    results = []
    for s in sessions:
        records = []
        present_c = 0
        absent_c = 0
        for rec in s.records:
            st = rec.student
            if rec.status == "PRESENT":
                present_c += 1
            else:
                absent_c += 1
            records.append(schemas.SessionRecordDetail(
                id=rec.id,
                student_id=st.id if st else rec.student_id,
                student_name=st.full_name if st else "Student",
                roll_number=st.roll_number if st else None,
                registration_number=st.registration_number if st else None,
                status=rec.status,
                evidence_count=rec.evidence_count,
                max_confidence=rec.max_confidence,
                is_manually_edited=rec.is_manually_edited
            ))
        photos = []
        for p in s.photos:
            photos.append(schemas.SessionPhotoResponse(
                id=p.id,
                photo_order=p.photo_order,
                raw_image_path=p.raw_image_path,
                annotated_image_path=p.annotated_image_path,
                faces_detected=p.faces_detected or 0
            ))

        results.append(schemas.SessionHistoryItem(
            session_id=s.id,
            session_date=s.session_date,
            attendance_weight=s.attendance_weight,
            session_number_of_day=s.session_number_of_day,
            status=s.status,
            verified_at=s.verified_at,
            present_count=present_c,
            absent_count=absent_c,
            total_enrolled=len(records),
            photos=photos,
            records=records
        ))
    return results


@router.delete("/{session_id}")
def delete_attendance_session(
    session_id: str,
    db: Session = Depends(get_db)
):
    """
    Deletes an attendance session (e.g. if taken mistakenly) along with all
    associated student attendance records and uploaded classroom evidence photos.
    """
    session = db.query(models.AttendanceSession).filter(
        models.AttendanceSession.id == session_id
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Attendance session not found.")

    alloc_id = session.allocation_id
    s_date = session.session_date

    for photo in session.photos:
        if photo.raw_image_path:
            storage_service.delete_photo(photo.raw_image_path)
        if photo.annotated_image_path:
            storage_service.delete_photo(photo.annotated_image_path)

    shutil.rmtree(settings.SESSIONS_DIR / str(session_id), ignore_errors=True)

    db.delete(session)
    db.commit()

    # Re-sequence remaining sessions on that day (1, 2, 3...)
    _resequence_day_sessions(db, alloc_id, s_date)

    return {
        "message": "Attendance session deleted successfully.",
        "session_id": session_id
    }
