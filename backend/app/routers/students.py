from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from ..database import get_db
from .. import models, schemas
from ..services.storage import storage_service
from ..services.vision import vision_service
from ..config import settings

router = APIRouter(prefix="/students", tags=["Students & Enrollment"])

def resolve_college_id(db: Session, identifier: str) -> str:
    if identifier:
        col = db.query(models.College).filter(
            (models.College.id == identifier) | (models.College.code == identifier)
        ).first()
        if col:
            return col.id
    first_col = db.query(models.College).first()
    return first_col.id if first_col else identifier

@router.get("")
def list_students(
    college_id: Optional[str] = None,
    class_section_id: str = None,
    q: str = None,
    db: Session = Depends(get_db)
):
    resolved_cid = resolve_college_id(db, college_id)
    query = db.query(models.Student).filter(models.Student.college_id == resolved_cid)
    if class_section_id:
        query = query.join(models.SectionEnrollment).filter(models.SectionEnrollment.class_section_id == class_section_id)
    if q:
        search_pattern = f"%{q.strip()}%"
        query = query.filter(
            or_(
                models.Student.full_name.ilike(search_pattern),
                func.coalesce(models.Student.roll_number, "").ilike(search_pattern),
                func.coalesce(models.Student.registration_number, "").ilike(search_pattern),
            )
        )
    students = query.order_by(func.coalesce(models.Student.roll_number, models.Student.registration_number)).all()
    results = []
    for s in students:
        enr = s.enrollments[0] if s.enrollments else None
        results.append({
            "student_id": s.id,
            "roll_number": s.roll_number,
            "registration_number": s.registration_number,
            "full_name": s.full_name,
            "is_active": s.is_active,
            "class_section_id": enr.class_section_id if enr else None,
            "section_name": f"Sem {enr.class_section.semester} - {enr.class_section.section_name}" if enr and enr.class_section else "Unassigned",
            "face_count": len(s.embeddings),
            "has_registered_faces": len(s.embeddings) > 0,
            "photo_url": s.embeddings[0].photo_path if s.embeddings else None,
        })
    return results

@router.get("/{student_id}")
def get_student_details(student_id: str, db: Session = Depends(get_db)):
    student = db.query(models.Student).filter(models.Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")
    enr = student.enrollments[0] if student.enrollments else None
    return {
        "student_id": student.id,
        "roll_number": student.roll_number,
        "registration_number": student.registration_number,
        "full_name": student.full_name,
        "is_active": student.is_active,
        "class_section_id": enr.class_section_id if enr else None,
        "face_count": len(student.embeddings),
        "faces": [
            {"id": e.id, "photo_path": e.photo_path, "created_at": e.created_at}
            for e in student.embeddings
        ]
    }

@router.post("", response_model=schemas.StudentResponse)
def register_student(student: schemas.StudentCreate, db: Session = Depends(get_db)):
    resolved_cid = resolve_college_id(db, student.college_id)
    roll = student.roll_number.strip() if student.roll_number and student.roll_number.strip() else None
    reg = student.registration_number.strip() if student.registration_number and student.registration_number.strip() else None

    # Validate that at least one identifier is present
    if not roll and not reg:
        raise HTTPException(
            status_code=400,
            detail="At least one identifier (Registration Number or Roll Number) is mandatory."
        )

    # Check for duplicate roll number if provided
    if roll:
        existing_roll = db.query(models.Student).filter(
            models.Student.college_id == resolved_cid,
            models.Student.roll_number == roll
        ).first()
        if existing_roll:
            raise HTTPException(status_code=400, detail=f"Student with roll number '{roll}' already exists.")

    # Check for duplicate registration number if provided
    if reg:
        existing_reg = db.query(models.Student).filter(
            models.Student.college_id == resolved_cid,
            models.Student.registration_number == reg
        ).first()
        if existing_reg:
            raise HTTPException(status_code=400, detail=f"Student with registration number '{reg}' already exists.")

    student_data = student.model_dump()
    student_data["college_id"] = resolved_cid
    student_data["roll_number"] = roll
    student_data["registration_number"] = reg
    student_data["full_name"] = student.full_name.strip()
    class_section_id = student_data.pop("class_section_id", None)

    db_student = models.Student(**student_data)
    db.add(db_student)
    db.commit()
    db.refresh(db_student)

    # Optionally enroll in class section immediately
    if class_section_id:
        enrollment = models.SectionEnrollment(
            class_section_id=class_section_id,
            student_id=db_student.id
        )
        db.add(enrollment)
        db.commit()

    return db_student

@router.put("/{student_id}")
def update_student(student_id: str, data: schemas.StudentUpdate, db: Session = Depends(get_db)):
    student = db.query(models.Student).filter(models.Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    new_roll = data.roll_number.strip() if data.roll_number is not None else student.roll_number
    new_reg = data.registration_number.strip() if data.registration_number is not None else student.registration_number

    # Normalize empty strings to None
    if new_roll == "":
        new_roll = None
    if new_reg == "":
        new_reg = None

    if not new_roll and not new_reg:
        raise HTTPException(
            status_code=400,
            detail="At least one identifier (Registration Number or Roll Number) is mandatory."
        )

    # Check duplicate roll number if changed
    if new_roll and new_roll != student.roll_number:
        dup = db.query(models.Student).filter(
            models.Student.college_id == student.college_id,
            models.Student.roll_number == new_roll,
            models.Student.id != student.id
        ).first()
        if dup:
            raise HTTPException(status_code=400, detail=f"Student with roll number '{new_roll}' already exists.")

    # Check duplicate registration number if changed
    if new_reg and new_reg != student.registration_number:
        dup = db.query(models.Student).filter(
            models.Student.college_id == student.college_id,
            models.Student.registration_number == new_reg,
            models.Student.id != student.id
        ).first()
        if dup:
            raise HTTPException(status_code=400, detail=f"Student with registration number '{new_reg}' already exists.")

    student.roll_number = new_roll
    student.registration_number = new_reg

    if data.full_name is not None and data.full_name.strip():
        student.full_name = data.full_name.strip()
    if data.is_active is not None:
        student.is_active = data.is_active

    if data.class_section_id is not None:
        enr = db.query(models.SectionEnrollment).filter(models.SectionEnrollment.student_id == student_id).first()
        if enr:
            enr.class_section_id = data.class_section_id
        else:
            new_enr = models.SectionEnrollment(class_section_id=data.class_section_id, student_id=student_id)
            db.add(new_enr)

    db.commit()
    db.refresh(student)
    return {
        "message": "Student updated successfully.",
        "student_id": student.id,
        "roll_number": student.roll_number,
        "registration_number": student.registration_number,
        "full_name": student.full_name,
        "is_active": student.is_active,
    }

@router.delete("/{student_id}")
def delete_student(student_id: str, db: Session = Depends(get_db)):
    student = db.query(models.Student).filter(models.Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    # Clean up all associated face photos from storage
    for emb in student.embeddings:
        if emb.photo_path:
            storage_service.delete_photo(emb.photo_path)

    db.delete(student)
    db.commit()
    return {"message": "Student deleted successfully."}

@router.post("/{student_id}/enroll-section")
def enroll_student_in_section(student_id: str, class_section_id: str, db: Session = Depends(get_db)):
    existing = db.query(models.SectionEnrollment).filter(
        models.SectionEnrollment.class_section_id == class_section_id,
        models.SectionEnrollment.student_id == student_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Student is already enrolled in this class section.")

    enrollment = models.SectionEnrollment(
        class_section_id=class_section_id,
        student_id=student_id
    )
    db.add(enrollment)
    db.commit()
    return {"message": "Student successfully enrolled in section."}

@router.post("/{student_id}/add-face")
def add_student_face_portrait(
    student_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    """
    Uploads a reference face portrait for the student.
    Validates exactly 1 face is present, extracts 128D embedding, and saves to database.
    Supports multiple face photos per student (1:N) for enhanced recognition accuracy.
    """
    student = db.query(models.Student).filter(models.Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    # 1. Save uploaded file to local cache first (defer cloud upload until face is verified)
    full_path, unique_name = storage_service.save_enrollment_photo_locally(student_id, file)

    # 2. Extract embedding using YuNet + SFace
    try:
        embedding = vision_service.extract_enrollment_embedding(full_path)
    except ValueError as e:
        # If no face or invalid face detected, delete local temp file and return error
        if full_path.exists():
            full_path.unlink()
        raise HTTPException(status_code=400, detail=str(e))

    # 3. Upload to Firebase Cloud Storage now that face is validated
    stored_ref = storage_service.upload_enrollment_photo(full_path, student_id, unique_name)

    # 4. Save embedding and photo URL in database
    db_emb = models.StudentFaceEmbedding(
        student_id=student_id,
        photo_path=stored_ref,
        embedding=embedding,
        model_version="sface_2021dec"
    )
    db.add(db_emb)
    db.commit()
    db.refresh(db_emb)

    total_faces = db.query(models.StudentFaceEmbedding).filter(
        models.StudentFaceEmbedding.student_id == student_id
    ).count()

    return {
        "message": "Face registered successfully.",
        "embedding_id": db_emb.id,
        "total_registered_faces": total_faces,
        "photo_path": stored_ref
    }

@router.get("/{student_id}/faces")
def get_student_faces(student_id: str, db: Session = Depends(get_db)):
    faces = db.query(models.StudentFaceEmbedding).filter(models.StudentFaceEmbedding.student_id == student_id).all()
    return [
        {
            "id": f.id,
            "photo_path": f.photo_path,
            "created_at": f.created_at
        }
        for f in faces
    ]

@router.delete("/faces/{embedding_id}")
def delete_student_face(embedding_id: str, db: Session = Depends(get_db)):
    emb = db.query(models.StudentFaceEmbedding).filter(models.StudentFaceEmbedding.id == embedding_id).first()
    if not emb:
        raise HTTPException(status_code=404, detail="Face template not found.")

    photo_ref = emb.photo_path
    db.delete(emb)
    db.commit()

    if photo_ref:
        storage_service.delete_photo(photo_ref)

    return {"message": "Face portrait template deleted successfully."}

@router.put("/faces/{embedding_id}")
def replace_student_face(
    embedding_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    """
    Replaces an existing face portrait embedding with a newly uploaded photo.
    Validates exactly 1 face is present, updates the 128D embedding, and removes the old photo.
    """
    emb = db.query(models.StudentFaceEmbedding).filter(models.StudentFaceEmbedding.id == embedding_id).first()
    if not emb:
        raise HTTPException(status_code=404, detail="Face template not found.")

    old_photo_ref = emb.photo_path
    student_id = emb.student_id

    # 1. Save new uploaded file to local cache first
    full_path, unique_name = storage_service.save_enrollment_photo_locally(student_id, file)

    # 2. Extract embedding using YuNet + SFace
    try:
        new_embedding = vision_service.extract_enrollment_embedding(full_path)
    except ValueError as e:
        if full_path.exists():
            full_path.unlink()
        raise HTTPException(status_code=400, detail=str(e))

    # 3. Upload new photo to Firebase now that face is validated
    new_stored_ref = storage_service.upload_enrollment_photo(full_path, student_id, unique_name)

    # 4. Update database record
    emb.photo_path = new_stored_ref
    emb.embedding = new_embedding
    emb.model_version = "sface_2021dec"
    db.commit()
    db.refresh(emb)

    # 4. Clean up old photo from cloud & local storage
    if old_photo_ref and old_photo_ref != new_stored_ref:
        storage_service.delete_photo(old_photo_ref)

    return {
        "message": "Face portrait replaced successfully.",
        "embedding_id": emb.id,
        "photo_path": new_stored_ref
    }

@router.get("/section/{class_section_id}")
def get_students_by_section(class_section_id: str, db: Session = Depends(get_db)):
    """Returns all students enrolled in a specific class section."""
    enrollments = (
        db.query(models.SectionEnrollment)
        .filter(models.SectionEnrollment.class_section_id == class_section_id)
        .all()
    )

    results = []
    for enr in enrollments:
        student = enr.student
        face_count = len(student.embeddings)
        results.append({
            "student_id": student.id,
            "roll_number": student.roll_number,
            "registration_number": student.registration_number,
            "full_name": student.full_name,
            "has_registered_faces": face_count > 0,
            "face_count": face_count
        })
    return results
