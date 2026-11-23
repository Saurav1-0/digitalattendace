import os
import shutil
import uuid
from pathlib import Path
from typing import Optional, Tuple
from fastapi import UploadFile
from ..config import settings

# Initialize Firebase Admin
firebase_bucket = None
firebase_key_path = Path(settings.FIREBASE_CREDENTIALS_PATH)

if firebase_key_path.is_file():
    try:
        import firebase_admin
        from firebase_admin import credentials, storage

        if not firebase_admin._apps:
            cred = credentials.Certificate(str(firebase_key_path))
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
    def save_enrollment_photo(student_id: str, file: UploadFile) -> Tuple[Path, str]:
        """
        Saves student face portrait to local disk cache and uploads to Firebase.
        Returns: (local_full_path, public_cloud_or_rel_url)
        """
        student_dir = settings.ENROLLMENT_DIR / str(student_id)
        student_dir.mkdir(parents=True, exist_ok=True)

        ext = Path(file.filename).suffix.lower() if file.filename else ".jpg"
        unique_name = f"{uuid.uuid4().hex[:8]}{ext}"
        destination = student_dir / unique_name

        with open(destination, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # Upload to Firebase
        cloud_path = f"enrollments/{student_id}/{unique_name}"
        cloud_url = StorageService.upload_to_firebase(destination, cloud_path)
        stored_ref = cloud_url or str(destination.relative_to(settings.STORAGE_DIR)).replace("\\", "/")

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


storage_service = StorageService()
