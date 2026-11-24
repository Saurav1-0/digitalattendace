import sys
import uuid
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app import models

client = TestClient(app)

def test_hod_full_crud():
    uid = uuid.uuid4().hex[:6].upper()
    dept_code = f"TD_{uid}"
    dept_code_mod = f"TDM_{uid}"
    sub_code = f"S_{uid}"
    sub_code_mod = f"SM_{uid}"
    roll = f"R_{uid}"
    roll_mod = f"RM_{uid}"
    reg = f"REG_{uid}"
    reg_mod = f"REGM_{uid}"
    prof_email = f"prof_{uid.lower()}@institution.edu"
    prof_email_mod = f"prof_mod_{uid.lower()}@institution.edu"

    # Clean any leftover previous tests
    db = SessionLocal()
    db.query(models.Department).filter(models.Department.code.in_(["TEST_DEPT", "TEST_DEPT_MOD"])).delete()
    db.commit()
    db.close()

    print("\n--- 1. Testing Department CRUD ---")
    # CREATE
    res = client.post("/api/academic/departments", json={"college_id": "CUR", "code": dept_code, "name": f"Dept {uid}"})
    assert res.status_code == 200, res.text
    dept_id = res.json()["id"]
    print(f"Created Dept ID: {dept_id}")

    # READ
    res = client.get("/api/academic/departments")
    assert res.status_code == 200
    depts = res.json()
    assert any(d["id"] == dept_id for d in depts)

    # UPDATE
    res = client.put(f"/api/academic/departments/{dept_id}", json={"code": dept_code_mod, "name": f"Dept {uid} Modified"})
    assert res.status_code == 200
    assert res.json()["code"] == dept_code_mod
    print("Updated Dept successfully")

    print("\n--- 2. Testing Class Section CRUD ---")
    # CREATE
    res = client.post("/api/academic/class-sections", json={
        "college_id": "CUR",
        "department_id": dept_id,
        "semester": 6,
        "section_name": "T",
        "academic_year": "2026-2027"
    })
    assert res.status_code == 200, res.text
    sec_id = res.json()["id"]
    print(f"Created Class Section ID: {sec_id}")

    # READ
    res = client.get(f"/api/academic/class-sections?department_id={dept_id}")
    assert res.status_code == 200
    sections = res.json()
    assert any(s["id"] == sec_id for s in sections)

    # UPDATE
    res = client.put(f"/api/academic/class-sections/{sec_id}", json={
        "department_id": dept_id,
        "semester": 6,
        "section_name": "T2",
        "academic_year": "2026-2027",
        "is_active": True
    })
    assert res.status_code == 200
    assert res.json()["section_name"] == "T2"
    print("Updated Class Section successfully")

    print("\n--- 3. Testing Subject CRUD ---")
    # CREATE
    res = client.post("/api/academic/subjects", json={
        "college_id": "CUR",
        "department_id": dept_id,
        "code": sub_code,
        "name": "Software Testing Systems",
        "scheme_version": "2026",
        "credits": 4
    })
    assert res.status_code == 200, res.text
    sub_id = res.json()["id"]
    print(f"Created Subject ID: {sub_id}")

    # READ
    res = client.get(f"/api/academic/subjects?department_id={dept_id}")
    assert res.status_code == 200
    subjects = res.json()
    assert any(s["id"] == sub_id for s in subjects)

    # UPDATE
    res = client.put(f"/api/academic/subjects/{sub_id}", json={
        "code": sub_code_mod,
        "name": "Software Testing Systems (Advanced)",
        "department_id": dept_id,
        "scheme_version": "2026-V2",
        "credits": 4
    })
    assert res.status_code == 200
    assert res.json()["code"] == sub_code_mod
    print("Updated Subject successfully")

    print("\n--- 4. Testing Faculty & Allocation CRUD ---")
    # CREATE Faculty
    res = client.post("/api/academic/faculty", json={
        "full_name": "Dr. Test Professor",
        "email": prof_email,
        "role": "FACULTY",
        "department_id": dept_id
    })
    assert res.status_code == 200, res.text
    fac_id = res.json()["id"]
    print(f"Created Faculty ID: {fac_id}")

    # UPDATE Faculty
    res = client.put(f"/api/academic/faculty/{fac_id}", json={
        "full_name": "Prof. Test Professor Ph.D.",
        "email": prof_email_mod,
        "role": "FACULTY",
        "department_id": dept_id
    })
    assert res.status_code == 200
    assert res.json()["full_name"] == "Prof. Test Professor Ph.D."
    print("Updated Faculty successfully")

    # ALLOCATE
    res = client.post("/api/academic/allocations", json={
        "faculty_id": fac_id,
        "subject_id": sub_id,
        "class_section_id": sec_id
    })
    assert res.status_code == 200, res.text
    alloc_id = res.json()["id"]
    print(f"Allocated Faculty, Allocation ID: {alloc_id}")

    # DELETE Allocation
    res = client.delete(f"/api/academic/allocations/{alloc_id}")
    assert res.status_code == 200
    print("Deleted Allocation successfully")

    # DELETE Faculty
    res = client.delete(f"/api/academic/faculty/{fac_id}")
    assert res.status_code == 200
    print("Deleted Faculty successfully")

    print("\n--- 5. Testing Student CRUD ---")
    # CREATE Student
    res = client.post("/api/students", json={
        "college_id": "CUR",
        "roll_number": roll,
        "registration_number": reg,
        "full_name": "Test Student Alpha",
        "class_section_id": sec_id
    })
    assert res.status_code == 200, res.text
    std_id = res.json()["id"]
    print(f"Created Student ID: {std_id}")

    # READ Student
    res = client.get(f"/api/students?class_section_id={sec_id}")
    assert res.status_code == 200
    stds = res.json()
    assert any(s["student_id"] == std_id for s in stds)

    # UPDATE Student
    res = client.put(f"/api/students/{std_id}", json={
        "roll_number": roll_mod,
        "registration_number": reg_mod,
        "full_name": "Test Student Alpha Modified",
        "class_section_id": sec_id,
        "is_active": True
    })
    assert res.status_code == 200
    assert res.json()["full_name"] == "Test Student Alpha Modified"
    print("Updated Student successfully")

    # READ Face list for student
    res = client.get(f"/api/students/{std_id}/faces")
    assert res.status_code == 200
    assert isinstance(res.json(), list)

    # DELETE Student
    res = client.delete(f"/api/students/{std_id}")
    assert res.status_code == 200
    print("Deleted Student successfully")

    # CLEANUP Class Section, Subject, Department
    res = client.delete(f"/api/academic/subjects/{sub_id}")
    assert res.status_code == 200
    print("Deleted Subject successfully")

    res = client.delete(f"/api/academic/class-sections/{sec_id}")
    assert res.status_code == 200
    print("Deleted Class Section successfully")

    res = client.delete(f"/api/academic/departments/{dept_id}")
    assert res.status_code == 200
    print("Deleted Department successfully")

    print("\n[SUCCESS] ALL HOD CRUD TESTS PASSED CLEANLY!")

if __name__ == "__main__":
    test_hod_full_crud()
