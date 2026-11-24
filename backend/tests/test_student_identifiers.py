import sys
import uuid
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_student_identifiers_validation_and_search():
    uid = uuid.uuid4().hex[:6].upper()
    roll_only = f"ROLL_{uid}"
    reg_only = f"REG_{uid}"
    roll_both = f"RB_{uid}"
    reg_both = f"REGB_{uid}"

    # 1. Validation: Creation with NEITHER roll nor reg must fail
    print("\n--- TEST 1: Reject student with neither roll nor reg ---")
    res = client.post("/api/students", json={
        "college_id": "CUR",
        "roll_number": "",
        "registration_number": "",
        "full_name": "Ghost Student"
    })
    assert res.status_code in [400, 422], f"Expected 400/422 but got {res.status_code}: {res.text}"
    print("Correctly rejected student without any identifier.")

    res = client.post("/api/students", json={
        "college_id": "CUR",
        "roll_number": None,
        "registration_number": None,
        "full_name": "Ghost Student 2"
    })
    assert res.status_code in [400, 422], f"Expected 400/422 but got {res.status_code}: {res.text}"
    print("Correctly rejected student with None identifiers.")

    # 2. Creation with Roll Number ONLY
    print("\n--- TEST 2: Create student with Roll Number ONLY ---")
    res = client.post("/api/students", json={
        "college_id": "CUR",
        "roll_number": roll_only,
        "registration_number": None,
        "full_name": f"Student Roll Only {uid}"
    })
    assert res.status_code == 200, res.text
    id_roll_only = res.json()["id"]
    print(f"Created student with Roll Only, ID: {id_roll_only}")

    # 3. Creation with Registration Number ONLY
    print("\n--- TEST 3: Create student with Registration Number ONLY ---")
    res = client.post("/api/students", json={
        "college_id": "CUR",
        "roll_number": None,
        "registration_number": reg_only,
        "full_name": f"Student Reg Only {uid}"
    })
    assert res.status_code == 200, res.text
    id_reg_only = res.json()["id"]
    print(f"Created student with Reg Only, ID: {id_reg_only}")

    # 4. Creation with BOTH
    print("\n--- TEST 4: Create student with BOTH Roll & Registration ---")
    res = client.post("/api/students", json={
        "college_id": "CUR",
        "roll_number": roll_both,
        "registration_number": reg_both,
        "full_name": f"Student Both {uid}"
    })
    assert res.status_code == 200, res.text
    id_both = res.json()["id"]
    print(f"Created student with Both, ID: {id_both}")

    # 5. Search by Roll Number in /api/students?q=...
    print("\n--- TEST 5: Search /api/students by Roll Number ---")
    res = client.get(f"/api/students?q={roll_only}")
    assert res.status_code == 200
    stds = res.json()
    assert any(s["student_id"] == id_roll_only for s in stds), "Student with Roll Only not found by roll query"
    print("Search by roll number succeeded.")

    # 6. Search by Registration Number in /api/students?q=...
    print("\n--- TEST 6: Search /api/students by Registration Number ---")
    res = client.get(f"/api/students?q={reg_only}")
    assert res.status_code == 200
    stds = res.json()
    assert any(s["student_id"] == id_reg_only for s in stds), "Student with Reg Only not found by reg query"
    print("Search by registration number succeeded.")

    # 7. Student Ledger Search in /api/reports/student/registration/{reg_number}
    print("\n--- TEST 7: Lookup student ledger by Roll Number ---")
    res = client.get(f"/api/reports/student/registration/{roll_only}")
    assert res.status_code == 200, res.text
    assert res.json()["student_id"] == id_roll_only
    print("Student ledger lookup by Roll Number succeeded.")

    print("\n--- TEST 8: Lookup student ledger by Registration Number ---")
    res = client.get(f"/api/reports/student/registration/{reg_only}")
    assert res.status_code == 200, res.text
    assert res.json()["student_id"] == id_reg_only
    print("Student ledger lookup by Registration Number succeeded.")

    # 8. Update: clearing both must fail
    print("\n--- TEST 9: Updating student to clear both identifiers must fail ---")
    res = client.put(f"/api/students/{id_both}", json={
        "roll_number": "",
        "registration_number": ""
    })
    assert res.status_code in [400, 422]
    print("Correctly rejected clearing both identifiers on update.")

    # 9. Update: updating roll while keeping reg
    print("\n--- TEST 10: Update student roll number ---")
    new_roll = f"ROLL_UPD_{uid}"
    res = client.put(f"/api/students/{id_both}", json={
        "roll_number": new_roll
    })
    assert res.status_code == 200
    assert res.json()["roll_number"] == new_roll
    print("Updated roll number successfully.")

    # Cleanup test students
    print("\n--- Cleanup ---")
    client.delete(f"/api/students/{id_roll_only}")
    client.delete(f"/api/students/{id_reg_only}")
    client.delete(f"/api/students/{id_both}")
    print("Cleaned up test students.")

    print("\n[SUCCESS] ALL VALIDATION & DUAL SEARCH TESTS PASSED!")

if __name__ == "__main__":
    test_student_identifiers_validation_and_search()
