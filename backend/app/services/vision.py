from typing import Dict, List, Tuple, Optional
from pathlib import Path
import cv2
import numpy as np
from ..config import settings
from .storage import StorageService

class VisionService:
    def __init__(self):
        self.detector_model_path = str(settings.DETECTOR_MODEL)
        self.recognizer_model_path = str(settings.RECOGNIZER_MODEL)
        self.cosine_threshold = settings.COSINE_THRESHOLD
        self.minimum_margin = settings.MINIMUM_MARGIN

        # Pre-initialize SFace recognizer
        self.recognizer = cv2.FaceRecognizerSF.create(
            self.recognizer_model_path, ""
        )

    def extract_enrollment_embedding(self, image_path: Path) -> List[float]:
        """Validates that exactly 1 face is present and extracts a 128D embedding."""
        image = cv2.imread(str(image_path))
        if image is None:
            raise ValueError(f"Could not load image: {image_path}")

        height, width = image.shape[:2]
        detector = cv2.FaceDetectorYN.create(
            self.detector_model_path,
            "",
            (width, height),
            0.8,
            0.3,
            5000
        )

        _, faces = detector.detect(image)
        if faces is None or len(faces) == 0:
            raise ValueError("No face detected in the portrait. Please upload a clear front-facing image.")
        if len(faces) > 1:
            raise ValueError(f"Multiple faces ({len(faces)}) detected. Reference image must have exactly 1 person.")

        aligned_face = self.recognizer.alignCrop(image, faces[0])
        embedding = self.recognizer.feature(aligned_face).flatten()
        return embedding.tolist()

    def match_face(
        self,
        query_embedding: np.ndarray,
        section_candidates: Dict[str, List[List[float]]]
    ) -> Dict:
        """
        Matches a query face against ONLY the candidates registered in this section.
        section_candidates format: { student_id: [ [128-d floats], [128-d floats] ] }
        Supports multiple stored embeddings per student by choosing the maximum similarity.
        """
        scores_by_student: Dict[str, float] = {}

        q_vec = query_embedding.reshape(1, -1).astype(np.float32)

        for student_id, stored_embeddings in section_candidates.items():
            best_student_score = -1.0
            for emb in stored_embeddings:
                s_vec = np.array(emb, dtype=np.float32).reshape(1, -1)
                score = self.recognizer.match(q_vec, s_vec, cv2.FaceRecognizerSF_FR_COSINE)
                if score > best_student_score:
                    best_student_score = float(score)

            scores_by_student[student_id] = best_student_score

        ranked = sorted(scores_by_student.items(), key=lambda item: item[1], reverse=True)

        if not ranked:
            return {
                "status": "unknown",
                "student_id": None,
                "best_score": 0.0,
                "margin": 0.0
            }

        best_student, best_score = ranked[0]
        second_score = ranked[1][1] if len(ranked) > 1 else -1.0
        margin = best_score - second_score

        if best_score < self.cosine_threshold:
            status = "unknown"
        elif margin < self.minimum_margin:
            status = "review"
        else:
            status = "matched"

        return {
            "status": status,
            "student_id": best_student if status == "matched" else None,
            "candidate_id": best_student,
            "best_score": best_score,
            "second_score": second_score,
            "margin": margin
        }

    def process_session_photos(
        self,
        session_id: str,
        photo_items: List[Tuple[Path, str]],
        section_candidates: Dict[str, List[List[float]]]
    ) -> Dict:
        """
        Processes multi-angle classroom photos for a session and outputs consolidated attendance.
        photo_items: list of (local_file_path, stored_cloud_or_rel_url)
        """
        session_annotated_dir = settings.SESSIONS_DIR / str(session_id) / "annotated"
        session_annotated_dir.mkdir(parents=True, exist_ok=True)

        student_evidence: Dict[str, int] = {}
        student_max_confidence: Dict[str, float] = {}
        review_students: set = set()
        photo_results = []

        for local_path, raw_ref_url in photo_items:
            image = cv2.imread(str(local_path))
            if image is None:
                continue

            height, width = image.shape[:2]
            detector = cv2.FaceDetectorYN.create(
                self.detector_model_path,
                "",
                (width, height),
                0.8,
                0.3,
                5000
            )

            _, faces = detector.detect(image)
            output_image = image.copy()
            faces_in_photo = 0

            if faces is not None:
                faces_in_photo = len(faces)
                for face in faces:
                    x, y, w, h = face[:4].astype(int)
                    aligned = self.recognizer.alignCrop(image, face)
                    emb = self.recognizer.feature(aligned).flatten()

                    match = self.match_face(emb, section_candidates)
                    status = match["status"]
                    student_id = match.get("student_id")
                    candidate_id = match.get("candidate_id")
                    score = match.get("best_score", 0.0)

                    if status == "matched" and student_id:
                        student_evidence[student_id] = student_evidence.get(student_id, 0) + 1
                        student_max_confidence[student_id] = max(
                            student_max_confidence.get(student_id, 0.0), score
                        )
                        label = f"{student_id} ({score:.2f})"
                        color = (0, 255, 0)
                    elif status == "review" and candidate_id:
                        review_students.add(candidate_id)
                        label = f"Review: {candidate_id}"
                        color = (0, 165, 255)
                    else:
                        label = "Unknown"
                        color = (0, 0, 255)

                    cv2.rectangle(output_image, (x, y), (x + w, y + h), color, 2)
                    cv2.putText(
                        output_image,
                        label,
                        (x, max(20, y - 10)),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.5,
                        color,
                        2
                    )

            # Save annotated image locally
            annotated_filename = f"{local_path.stem}_annotated.jpg"
            annotated_full_path = session_annotated_dir / annotated_filename
            cv2.imwrite(str(annotated_full_path), output_image)

            # Upload annotated image to Firebase if cloud storage is active
            annotated_cloud_path = f"sessions/{session_id}/annotated/{annotated_filename}"
            cloud_url = StorageService.upload_to_firebase(annotated_full_path, annotated_cloud_path)
            annotated_ref = cloud_url or str(annotated_full_path.relative_to(settings.STORAGE_DIR)).replace("\\", "/")

            photo_results.append({
                "raw_path": raw_ref_url,
                "annotated_path": annotated_ref,
                "faces_detected": faces_in_photo
            })

        return {
            "photo_results": photo_results,
            "student_evidence": student_evidence,
            "student_max_confidence": student_max_confidence,
            "review_students": list(review_students)
        }

vision_service = VisionService()
