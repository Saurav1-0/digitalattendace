"""
Seeds initial college, department, class-section, subjects, faculty allocation,
and enrolls existing students from backend/data/enrollment into the database.
"""
from pathlib import Path
from sqlalchemy.orm import Session
from app.database import SessionLocal, engine, Base
from app import models
from app.services.vision import vision_service
from app.services.storage import storage_service
from app.config import settings, BASE_DIR

def seed():
    Base.metadata.create_all(bind=engine)
    db: Session = SessionLocal()

    try:
        # 1. College
        college = db.query(models.College).filter(models.College.code == "CUR").first()
        if not college:
            college = models.College(code="CUR", name="College of Engineering & Technology")
            db.add(college)
            db.commit()
            db.refresh(college)
            print(f"[+] Created College: {college.name} ({college.code})")

        # 2. Department
        dept = db.query(models.Department).filter(
            models.Department.college_id == college.id,
            models.Department.code == "CSE"
        ).first()
        if not dept:
            dept = models.Department(college_id=college.id, code="CSE", name="Computer Science & Engineering")
            db.add(dept)
            db.commit()
            db.refresh(dept)
            print(f"[+] Created Department: {dept.name} ({dept.code})")

        # 3. Class Section: Sem 4 CSE-A
        sec = db.query(models.ClassSection).filter(
            models.ClassSection.department_id == dept.id,
            models.ClassSection.semester == 4,
            models.ClassSection.section_name == "A",
            models.ClassSection.academic_year == "2026-2027"
        ).first()
        if not sec:
            sec = models.ClassSection(
                college_id=college.id,
                department_id=dept.id,
                semester=4,
                section_name="A",
                academic_year="2026-2027",
                is_active=True
            )
            db.add(sec)
            db.commit()
            db.refresh(sec)
            print(f"[+] Created Class Section: Sem {sec.semester} {dept.code}-{sec.section_name} ({sec.academic_year})")

        # 4. Subjects
        subj = db.query(models.Subject).filter(
            models.Subject.college_id == college.id,
            models.Subject.code == "CS401",
            models.Subject.scheme_version == "2026_NEP"
        ).first()
        if not subj:
            subj = models.Subject(
                college_id=college.id,
                department_id=dept.id,
                code="CS401",
                name="Operating Systems",
                scheme_version="2026_NEP",
                credits=4
            )
            db.add(subj)
            db.commit()
            db.refresh(subj)
            print(f"[+] Created Subject: {subj.code} - {subj.name}")

        # 5. Faculty User
        faculty = db.query(models.User).filter(models.User.email == "prof.sharma@cur.edu").first()
        if not faculty:
            faculty = models.User(
                college_id=college.id,
                email="prof.sharma@cur.edu",
                password_hash="mock_hash_for_testing",
                full_name="Prof. Rajesh Sharma",
                role="FACULTY",
                department_id=dept.id
            )
            db.add(faculty)
            db.commit()
            db.refresh(faculty)
            print(f"[+] Created Faculty: {faculty.full_name}")

        # 6. Faculty Allocation
        alloc = db.query(models.FacultyAllocation).filter(
            models.FacultyAllocation.faculty_id == faculty.id,
            models.FacultyAllocation.subject_id == subj.id,
            models.FacultyAllocation.class_section_id == sec.id
        ).first()
        if not alloc:
            alloc = models.FacultyAllocation(
                faculty_id=faculty.id,
                subject_id=subj.id,
                class_section_id=sec.id,
                is_active=True
            )
            db.add(alloc)
            db.commit()
            db.refresh(alloc)
            print(f"[+] Allocated {faculty.full_name} -> {subj.code} -> Sem {sec.semester} {sec.section_name} (ID: {alloc.id})")

        # 7. Import Students & Reference Faces from backend/data/enrollment
        enrollment_source_dir = BASE_DIR / "data/enrollment"
        if enrollment_source_dir.is_dir():
            for student_folder in sorted(enrollment_source_dir.iterdir()):
                if not student_folder.is_dir():
                    continue

                student_id_str = student_folder.name
                student = db.query(models.Student).filter(
                    models.Student.college_id == college.id,
                    models.Student.registration_number == student_id_str
                ).first()

                if not student:
                    student = models.Student(
                        college_id=college.id,
                        roll_number=student_id_str,
                        registration_number=student_id_str,
                        full_name=f"Student {student_id_str}" if student_id_str != "alok" else "Alok Kumar"
                    )
                    db.add(student)
                    db.commit()
                    db.refresh(student)

                    # Enroll in Sem 4 CSE-A
                    enr = models.SectionEnrollment(
                        class_section_id=sec.id,
                        student_id=student.id
                    )
                    db.add(enr)
                    db.commit()
                    print(f"  [+] Enrolled student: {student.full_name} ({student.roll_number})")

                # Process all face images for this student (supports multi-face)
                for img_path in student_folder.iterdir():
                    if img_path.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                        continue

                    # Check if this photo was already processed
                    existing_emb = db.query(models.StudentFaceEmbedding).filter(
                        models.StudentFaceEmbedding.student_id == student.id,
                        models.StudentFaceEmbedding.photo_path.like(f"%{img_path.name}")
                    ).first()

                    if not existing_emb:
                        try:
                            emb = vision_service.extract_enrollment_embedding(img_path)
                            db_emb = models.StudentFaceEmbedding(
                                student_id=student.id,
                                photo_path=f"enrollments/{student.id}/{img_path.name}",
                                embedding=emb,
                                model_version="sface_2021dec"
                            )
                            db.add(db_emb)
                            db.commit()
                            print(f"      Face embedding saved: {img_path.name}")
                        except Exception as e:
                            print(f"      Skipped {img_path.name}: {e}")

        print("\n[SUCCESS] Database seeded successfully!")

    finally:
        db.close()

if __name__ == "__main__":
    seed()
