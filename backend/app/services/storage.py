import os
import shutil
import uuid
from pathlib import Path
from typing import Optional, Tuple
from fastapi import UploadFile
from ..config import settings

import json

# Initialize Firebase Admin
firebase_bucket = None
firebase_key_json = os.environ.get("FIREBASE_CREDENTIALS_JSON")
firebase_key_path = Path(settings.FIREBASE_CREDENTIALS_PATH)

try:
    import firebase_admin
    from firebase_admin import credentials, storage

    if not firebase_admin._apps:
        cred = None
        if firebase_key_json:
            try:
                cred_dict = json.loads(firebase_key_json)
                cred = credentials.Certificate(cred_dict)
            except Exception as ex:
                print(f"[Firebase Storage] Error parsing FIREBASE_CREDENTIALS_JSON: {ex}")
        elif firebase_key_path.is_file():
            cred = credentials.Certificate(str(firebase_key_path))

        if cred:
            bucket_name = settings.FIREBASE_STORAGE_BUCKET
            firebase_admin.initialize_app(cred, {
                "storageBucket": bucket_name
            } if bucket_name else None)
            firebase_bucket = storage.bucket()
            print(f"[Firebase Storage] Connected to cloud bucket: {firebase_bucket.name}")
except Exception as e:
    print(f"[Firebase Storage] Warning: Could not initialize Firebase ({e}). Using local storage.")
    firebase_bucket = None


class StorageService:
    @staticmethod
    def upload_to_firebase(local_path: Path, cloud_dest_path: str) -> Optional[str]:
        """Uploads a local file to Firebase Cloud Storage and returns the public URL."""
        if not firebase_bucket:
            return None
        try:
            blob = firebase_bucket.blob(cloud_dest_path)
            blob.upload_from_filename(str(local_path), content_type="image/jpeg")
            blob.make_public()
            return blob.public_url
        except Exception as e:
            print(f"[Firebase Storage Error] Failed to upload {cloud_dest_path}: {e}")
            return None

    @staticmethod
    def save_enrollment_photo_locally(student_id: str, file: UploadFile) -> Tuple[Path, str]:
        """
        Saves student face portrait to local disk cache only.
        Cloud upload is deferred until face detection and embedding extraction succeed.
        Returns: (local_full_path, unique_filename)
        """
        student_dir = settings.ENROLLMENT_DIR / str(student_id)
        student_dir.mkdir(parents=True, exist_ok=True)

        ext = Path(file.filename).suffix.lower() if file.filename else ".jpg"
        unique_name = f"{uuid.uuid4().hex[:8]}{ext}"
        destination = student_dir / unique_name

        with open(destination, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        return destination, unique_name

    @staticmethod
    def upload_enrollment_photo(destination: Path, student_id: str, unique_name: str) -> str:
        """Uploads validated local face photo to Firebase Cloud Storage."""
        cloud_path = f"enrollments/{student_id}/{unique_name}"
        cloud_url = StorageService.upload_to_firebase(destination, cloud_path)
        stored_ref = cloud_url or str(destination.relative_to(settings.STORAGE_DIR)).replace("\\", "/")
        return stored_ref

    @staticmethod
    def save_enrollment_photo(student_id: str, file: UploadFile) -> Tuple[Path, str]:
        """
        Saves student face portrait to local disk cache and uploads to Firebase.
        Returns: (local_full_path, public_cloud_or_rel_url)
        """
        destination, unique_name = StorageService.save_enrollment_photo_locally(student_id, file)
        stored_ref = StorageService.upload_enrollment_photo(destination, student_id, unique_name)
        return destination, stored_ref

    @staticmethod
    def save_session_photo(session_id: str, file: UploadFile) -> Tuple[Path, str]:
        """
        Saves classroom photo to local disk cache and uploads to Firebase.
        Returns: (local_full_path, public_cloud_or_rel_url)
        """
        session_raw_dir = settings.SESSIONS_DIR / str(session_id) / "raw"
        session_raw_dir.mkdir(parents=True, exist_ok=True)

        ext = Path(file.filename).suffix.lower() if file.filename else ".jpg"
        unique_name = f"{uuid.uuid4().hex[:8]}_{file.filename}"
        destination = session_raw_dir / unique_name

        with open(destination, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        cloud_path = f"sessions/{session_id}/raw/{unique_name}"
        cloud_url = StorageService.upload_to_firebase(destination, cloud_path)
        stored_ref = cloud_url or str(destination.relative_to(settings.STORAGE_DIR)).replace("\\", "/")

        return destination, stored_ref

    @staticmethod
    def delete_photo(stored_ref: str) -> bool:
        """
        Deletes a photo from Firebase Cloud Storage and local disk.
        stored_ref can be:
        1. Full cloud URL: https://storage.googleapis.com/<bucket>/enrollments/...
        2. Relative path: enrollments/... or sessions/...
        """
        if not stored_ref:
            return False

        # 1. Delete from Firebase if bucket is active
        if firebase_bucket:
            try:
                cloud_blob_path = None
                if "storage.googleapis.com" in stored_ref:
                    # extract path after bucket name
                    parts = stored_ref.split(f"{firebase_bucket.name}/")
                    if len(parts) > 1:
                        cloud_blob_path = parts[1]
                elif stored_ref.startswith("enrollments/") or stored_ref.startswith("sessions/"):
                    cloud_blob_path = stored_ref

                if cloud_blob_path:
                    blob = firebase_bucket.blob(cloud_blob_path)
                    if blob.exists():
                        blob.delete()
                        print(f"[Firebase Storage] Deleted cloud blob: {cloud_blob_path}")
            except Exception as e:
                print(f"[Firebase Storage Error] Failed to delete blob: {e}")

        # 2. Delete from local storage if exists
        try:
            rel_path = None
            if stored_ref.startswith("enrollments/") or stored_ref.startswith("sessions/"):
                rel_path = stored_ref
            elif "enrollments/" in stored_ref:
                rel_path = "enrollments/" + stored_ref.split("enrollments/")[1]
            elif "sessions/" in stored_ref:
                rel_path = "sessions/" + stored_ref.split("sessions/")[1]

            if rel_path:
                local_file = settings.STORAGE_DIR / rel_path
                if local_file.is_file():
                    local_file.unlink()
                    print(f"[Local Storage] Deleted local file: {local_file}")
        except Exception as e:
            print(f"[Local Storage Error] Failed to delete local file: {e}")

        return True


storage_service = StorageService()
