from typing import List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from ..database import get_db
from .. import models, schemas
from ..services.storage import storage_service
from ..services.vision import vision_service
from ..config import settings

router = APIRouter(prefix="/students", tags=["Students & Enrollment"])

@router.post("", response_model=schemas.StudentResponse)
def register_student(student: schemas.StudentCreate, db: Session = Depends(get_db)):
    existing = db.query(models.Student).filter(
        models.Student.college_id == student.college_id,
        models.Student.registration_number == student.registration_number
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Student with this registration number already exists.")

    student_data = student.model_dump()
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

    # 1. Save uploaded file to local cache and Firebase
    full_path, stored_ref = storage_service.save_enrollment_photo(student_id, file)

    # 2. Extract embedding using YuNet + SFace
    try:
        embedding = vision_service.extract_enrollment_embedding(full_path)
    except ValueError as e:
        # If no face or multiple faces detected, delete invalid file and return error
        if full_path.exists():
            full_path.unlink()
        raise HTTPException(status_code=400, detail=str(e))

    # 3. Save embedding and photo URL in database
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
        "photo_path": rel_path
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
