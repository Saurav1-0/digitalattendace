import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app import models

client = TestClient(app)

def test_full_system_flow():
    db = SessionLocal()

    # 1. Fetch the allocated class from DB
    alloc = db.query(models.FacultyAllocation).first()
    assert alloc is not None, "Faculty allocation not found. Run seed.py first."
    alloc_id = str(alloc.id)
    faculty_id = str(alloc.faculty_id)
    class_section_id = str(alloc.class_section_id)
    subject_id = alloc.subject_id
    db.close()

    print(f"\n[TEST 1] Faculty checks attendance status before starting (Alloc ID: {alloc_id})")
    resp = client.post("/api/sessions/check", json={"allocation_id": alloc_id})
    assert resp.status_code == 200
    data = resp.json()
    print("Initial check result:", data)
    assert "already_taken_today" in data

    # 2. Upload classroom photos and process AI detection & matching
    print("\n[TEST 2] Faculty marks attendance by uploading classroom photos...")
    photos_dir = BASE_DIR / "data/classroom_images/session_001"
    photo_files = list(photos_dir.glob("*.jpg"))[:2]  # Test with 2 classroom photos

    files = [
        ("files", (p.name, open(p, "rb"), "image/jpeg"))
        for p in photo_files
    ]

    data_form = {
        "allocation_id": alloc_id,
        "attendance_weight": "1",
        "session_number_of_day": str(data["next_session_number"])
    }

    resp = client.post("/api/sessions/process", data=data_form, files=files)
    assert resp.status_code == 200, f"Process failed: {resp.text}"
    session_data = resp.json()
    session_id = session_data["session_id"]
    print(f"Session processed successfully! Session ID: {session_id}")
    print(f"Summary: Total Enrolled={session_data['total_enrolled']}, Present={session_data['present_count']}, Review={session_data['review_count']}, Absent={session_data['absent_count']}")

    # 3. Faculty confirms provisional roster (confirm attendance)
    print("\n[TEST 3] Faculty reviews & confirms attendance...")
    confirm_records = [
        {"student_id": rec["student_id"], "status": "PRESENT" if rec["status"] in ["PRESENT", "REVIEW"] else "ABSENT"}
        for rec in session_data["records"]
    ]

    confirm_payload = {
        "faculty_id": faculty_id,
        "records": confirm_records
    }
    resp = client.post(f"/api/sessions/{session_id}/confirm", json=confirm_payload)
    assert resp.status_code == 200
    print("Confirmation response:", resp.json())

    # 4. Double-class warning test: Faculty checks again on same day
    print("\n[TEST 4] Faculty checks class again on same day (Warning check)...")
    resp2 = client.post("/api/sessions/check", json={"allocation_id": alloc_id})
    assert resp2.status_code == 200
    data2 = resp2.json()
    print("Duplicate check warning:", data2)
    assert data2["already_taken_today"] is True
    assert data2["next_session_number"] >= 2
    assert "Warning" in data2["warning_message"] or "Notice" in data2["warning_message"]

    # 5. Class-Subject Attendance Report test
    print("\n[TEST 5] Generate Attendance Ledger for Subject...")
    resp_report = client.get(f"/api/reports/class-section/{class_section_id}/subject/{subject_id}")
    assert resp_report.status_code == 200
    report_data = resp_report.json()
    print(f"Subject Report: {report_data['subject_code']} - {report_data['subject_name']}, Total Sessions: {report_data['total_sessions']}")
    for s in report_data["students"]:
        print(f"  Roll: {s['roll_number']} | Name: {s['full_name']} | Attended: {s['classes_attended']}/{s['total_classes_conducted']} ({s['attendance_percentage']}%)")

    # 6. Student Registration Number Search Report test
    print("\n[TEST 6] Search student by Registration Number...")
    sample_reg = report_data["students"][0]["registration_number"]
    resp_stud = client.get(f"/api/reports/student/registration/{sample_reg}")
    assert resp_stud.status_code == 200
    stud_data = resp_stud.json()
    print(f"Student Ledger: {stud_data['full_name']} ({stud_data['registration_number']}) | Overall: {stud_data['overall_percentage']}%")

    print("\n[SUCCESS] ALL SYSTEM TESTS PASSED PERFECTLY!")

if __name__ == "__main__":
    test_full_system_flow()
