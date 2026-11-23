from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from .. import models, schemas

router = APIRouter(prefix="/academic", tags=["Colleges & Academic Structure"])

def resolve_college_id(db: Session, identifier: str) -> str:
    if not identifier:
        return identifier
    col = db.query(models.College).filter(
        (models.College.id == identifier) | (models.College.code == identifier)
    ).first()
    return col.id if col else identifier

# --- Colleges ---
@router.post("/colleges", response_model=schemas.CollegeResponse)
def create_college(college: schemas.CollegeCreate, db: Session = Depends(get_db)):
    existing = db.query(models.College).filter(models.College.code == college.code).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"College code '{college.code}' already exists.")
    db_college = models.College(**college.model_dump())
    db.add(db_college)
    db.commit()
    db.refresh(db_college)
    return db_college

@router.get("/colleges", response_model=List[schemas.CollegeResponse])
def list_colleges(db: Session = Depends(get_db)):
    return db.query(models.College).all()

# --- Departments ---
@router.post("/departments", response_model=schemas.DepartmentResponse)
def create_department(dept: schemas.DepartmentCreate, db: Session = Depends(get_db)):
    # Handled by UniqueConstraint(college_id, code)
    existing = db.query(models.Department).filter(
        models.Department.college_id == dept.college_id,
        models.Department.code == dept.code
    ).first()
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"Department code '{dept.code}' already exists in this college."
        )
    db_dept = models.Department(**dept.model_dump())
    db.add(db_dept)
    db.commit()
    db.refresh(db_dept)
    return db_dept

@router.get("/departments", response_model=List[schemas.DepartmentResponse])
def list_departments(college_id: str = "CUR", db: Session = Depends(get_db)):
    resolved_cid = resolve_college_id(db, college_id)
    return db.query(models.Department).filter(models.Department.college_id == resolved_cid).all()

# --- Class Sections (Semester + Branch + Section) ---
@router.post("/class-sections", response_model=schemas.ClassSectionResponse)
def create_class_section(sec: schemas.ClassSectionCreate, db: Session = Depends(get_db)):
    resolved_cid = resolve_college_id(db, sec.college_id)
    sec_data = sec.model_dump()
    sec_data["college_id"] = resolved_cid
    existing = db.query(models.ClassSection).filter(
        models.ClassSection.department_id == sec.department_id,
        models.ClassSection.semester == sec.semester,
        models.ClassSection.section_name == sec.section_name,
        models.ClassSection.academic_year == sec.academic_year
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="This Class Section already exists.")
    db_sec = models.ClassSection(**sec_data)
    db.add(db_sec)
    db.commit()
    db.refresh(db_sec)
    return db_sec

@router.get("/class-sections", response_model=List[schemas.ClassSectionResponse])
def list_class_sections(college_id: str = "CUR", db: Session = Depends(get_db)):
    resolved_cid = resolve_college_id(db, college_id)
    return db.query(models.ClassSection).filter(
        models.ClassSection.college_id == resolved_cid,
        models.ClassSection.is_active == True
    ).all()

# --- Subjects (Supports Curriculum / Code Changes over time) ---
@router.post("/subjects", response_model=schemas.SubjectResponse)
def create_subject(subj: schemas.SubjectCreate, db: Session = Depends(get_db)):
    resolved_cid = resolve_college_id(db, subj.college_id)
    subj_data = subj.model_dump()
    subj_data["college_id"] = resolved_cid
    existing = db.query(models.Subject).filter(
        models.Subject.college_id == resolved_cid,
        models.Subject.department_id == subj.department_id,
        models.Subject.code == subj.code,
        models.Subject.scheme_version == subj.scheme_version
    ).first()
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"Subject {subj.code} with scheme {subj.scheme_version} already exists."
        )
    db_subj = models.Subject(**subj_data)
    db.add(db_subj)
    db.commit()
    db.refresh(db_subj)
    return db_subj

@router.get("/subjects", response_model=List[schemas.SubjectResponse])
def list_subjects(college_id: str = "CUR", db: Session = Depends(get_db)):
    resolved_cid = resolve_college_id(db, college_id)
    return db.query(models.Subject).filter(models.Subject.college_id == resolved_cid).all()

# --- Faculty Users List ---
@router.get("/faculty")
def list_faculty_members(college_id: str = "CUR", db: Session = Depends(get_db)):
    resolved_cid = resolve_college_id(db, college_id)
    faculty_users = db.query(models.User).filter(
        models.User.college_id == resolved_cid,
        models.User.role.in_(["FACULTY", "HOD"])
    ).all()
    return [
        {
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "role": u.role,
        }
        for u in faculty_users
    ]

@router.post("/faculty")
def create_faculty_member(data: schemas.FacultyCreate, db: Session = Depends(get_db)):
    resolved_cid = resolve_college_id(db, data.college_id)
    existing = db.query(models.User).filter(models.User.email == data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"User with email '{data.email}' already exists.")
    user = models.User(
        college_id=resolved_cid,
        email=data.email,
        full_name=data.full_name,
        role=data.role,
        password_hash="changeme"
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role
    }

# --- Faculty Allocations ---
@router.post("/allocations", response_model=schemas.FacultyAllocationResponse)
def allocate_faculty(alloc: schemas.FacultyAllocationCreate, db: Session = Depends(get_db)):
    existing = db.query(models.FacultyAllocation).filter(
        models.FacultyAllocation.faculty_id == alloc.faculty_id,
        models.FacultyAllocation.subject_id == alloc.subject_id,
        models.FacultyAllocation.class_section_id == alloc.class_section_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Faculty is already allocated to this class and subject.")
    db_alloc = models.FacultyAllocation(**alloc.model_dump())
    db.add(db_alloc)
    db.commit()
    db.refresh(db_alloc)
    return db_alloc

@router.get("/allocations")
def list_all_allocations(db: Session = Depends(get_db)):
    allocations = (
        db.query(models.FacultyAllocation)
        .join(models.ClassSection)
        .join(models.Subject)
        .join(models.User)
        .filter(models.FacultyAllocation.is_active == True)
        .all()
    )
    return [
        {
            "allocation_id": a.id,
            "faculty_id": a.faculty_id,
            "faculty_name": a.faculty.full_name if a.faculty else "Faculty",
            "subject_id": a.subject_id,
            "subject_code": a.subject.code,
            "subject_name": a.subject.name,
            "class_section_id": a.class_section.id,
            "semester": a.class_section.semester,
            "section_name": a.class_section.section_name,
            "academic_year": a.class_section.academic_year
        }
        for a in allocations
    ]

@router.get("/allocations/faculty/{faculty_id}")
def get_faculty_active_classes(faculty_id: str, db: Session = Depends(get_db)):
    """Used by Faculty UI to display active assigned classes."""
    query = (
        db.query(models.FacultyAllocation)
        .join(models.ClassSection)
        .join(models.Subject)
        .filter(
            models.FacultyAllocation.is_active == True,
            models.ClassSection.is_active == True
        )
    )

    if faculty_id and faculty_id not in ["all", "any"]:
        # Check if faculty_id is a user UUID or 'prof.sharma' / 'default'
        if faculty_id in ["prof.sharma", "default"]:
            # find first faculty
            first_fac = db.query(models.User).filter(models.User.role.in_(["FACULTY", "HOD"])).first()
            if first_fac:
                allocations = query.filter(models.FacultyAllocation.faculty_id == first_fac.id).all()
            else:
                allocations = query.all()
        else:
            allocations = query.filter(models.FacultyAllocation.faculty_id == faculty_id).all()
    else:
        allocations = query.all()

    results = []
    for a in allocations:
        results.append({
            "allocation_id": a.id,
            "faculty_id": a.faculty_id,
            "faculty_name": a.faculty.full_name if a.faculty else "Faculty",
            "subject_id": a.subject_id,
            "subject_code": a.subject.code,
            "subject_name": a.subject.name,
            "class_section_id": a.class_section.id,
            "semester": a.class_section.semester,
            "section_name": a.class_section.section_name,
            "academic_year": a.class_section.academic_year
        })
    return results
