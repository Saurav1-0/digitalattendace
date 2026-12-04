from typing import Dict, List, Tuple, Optional
from pathlib import Path
import cv2
import numpy as np
from PIL import Image as PILImage, ImageOps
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

    def _load_image_safely(self, image_path: Path) -> Optional[np.ndarray]:
        """
        Safely loads an image handling phone EXIF rotation, RGBA/CMYK modes,
        and format conversion to OpenCV BGR numpy array.
        """
        try:
            with PILImage.open(image_path) as pil_img:
                pil_img = ImageOps.exif_transpose(pil_img)
                if pil_img.mode != "RGB":
                    pil_img = pil_img.convert("RGB")
                rgb_arr = np.array(pil_img)
                return cv2.cvtColor(rgb_arr, cv2.COLOR_RGB2BGR)
        except Exception:
            return cv2.imread(str(image_path))

    def extract_enrollment_embedding(self, image_path: Path) -> List[float]:
        """
        Validates that a face is present and extracts a 128D embedding.
        Auto-normalizes image resolution (up to 1600px) and checks orientation.
        """
        image = self._load_image_safely(image_path)
        if image is None:
            raise ValueError(f"Could not load image: {image_path}")

        def detect_on_img(img):
            h, w = img.shape[:2]
            max_dim = 1600
            if max(h, w) > max_dim:
                scale = max_dim / max(h, w)
                scaled = cv2.resize(img, (int(w * scale), int(h * scale)))
            else:
                scaled = img
            sh, sw = scaled.shape[:2]
            detector = cv2.FaceDetectorYN.create(
                self.detector_model_path,
                "",
                (sw, sh),
                0.55,
                0.3,
                5000
            )
            _, f_list = detector.detect(scaled)
            return scaled, f_list

        scaled_img, faces = detect_on_img(image)

        # If no face detected, try 90-degree rotations (in case of phone camera EXIF orientation)
        if faces is None or len(faces) == 0:
            for rot in [cv2.ROTATE_90_CLOCKWISE, cv2.ROTATE_90_COUNTERCLOCKWISE, cv2.ROTATE_180]:
                rot_img = cv2.rotate(image, rot)
                rot_scaled, rot_faces = detect_on_img(rot_img)
                if rot_faces is not None and len(rot_faces) > 0:
                    scaled_img, faces = rot_scaled, rot_faces
                    break

        if faces is None or len(faces) == 0:
            raise ValueError("No face detected in the portrait. Please upload a clear front-facing image.")

        # If multiple faces detected, check if there is a dominant primary face
        if len(faces) > 1:
            sorted_faces = sorted(faces, key=lambda f: f[2] * f[3], reverse=True)
            primary_area = sorted_faces[0][2] * sorted_faces[0][3]
            secondary_area = sorted_faces[1][2] * sorted_faces[1][3]
            if primary_area >= 2.5 * secondary_area:
                faces = [sorted_faces[0]]
            else:
                raise ValueError(f"Multiple people ({len(faces)}) detected in portrait. Please upload a photo with only 1 person.")

        aligned_face = self.recognizer.alignCrop(scaled_img, faces[0])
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
        section_candidates: Dict[str, List[List[float]]],
        student_labels: Optional[Dict[str, str]] = None
    ) -> Dict:
        """
        Processes multi-angle classroom photos for a session and outputs consolidated attendance.
        photo_items: list of (local_file_path, stored_cloud_or_rel_url)
        student_labels: optional mapping { student_id: "Roll / Name" } for readable bounding box labels
        """
        labels_map = student_labels or {}
        session_annotated_dir = settings.SESSIONS_DIR / str(session_id) / "annotated"
        session_annotated_dir.mkdir(parents=True, exist_ok=True)

        student_evidence: Dict[str, int] = {}
        student_max_confidence: Dict[str, float] = {}
        review_students: set = set()
        photo_results = []

        for local_path, raw_ref_url in photo_items:
            image = self._load_image_safely(local_path)
            if image is None:
                continue

            # Auto-downscale high-res images (e.g. 12-48MP smartphone photos) to max 1920px
            # This protects Cloud Run from Out-Of-Memory (OOM) crashes and speeds up inference 5x-10x
            height, width = image.shape[:2]
            max_dim = 1920
            if max(height, width) > max_dim:
                scale = max_dim / max(height, width)
                new_w = int(width * scale)
                new_h = int(height * scale)
                image = cv2.resize(image, (new_w, new_h), interpolation=cv2.INTER_AREA)
                height, width = new_h, new_w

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
                        display_name = labels_map.get(student_id, student_id[:8])
                        label = f"{display_name} ({score:.2f})"
                        color = (0, 220, 0)
                    elif status == "review" and candidate_id:
                        review_students.add(candidate_id)
                        display_name = labels_map.get(candidate_id, candidate_id[:8])
                        label = f"Review: {display_name} ({score:.2f})"
                        color = (0, 165, 255)
                    else:
                        label = "Unknown"
                        color = (0, 0, 255)

                    cv2.rectangle(output_image, (x, y), (x + w, y + h), color, 2)
                    font_scale = 0.5
                    thickness = 1
                    (text_w, text_h), baseline = cv2.getTextSize(
                        label, cv2.FONT_HERSHEY_SIMPLEX, font_scale, thickness
                    )
                    label_y = max(text_h + 6, y - 6)
                    cv2.rectangle(
                        output_image,
                        (x, label_y - text_h - 4),
                        (x + text_w + 6, label_y + baseline),
                        color,
                        -1
                    )
                    cv2.putText(
                        output_image,
                        label,
                        (x + 3, label_y - 2),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        font_scale,
                        (0, 0, 0) if status in ("matched", "review") else (255, 255, 255),
                        thickness,
                        cv2.LINE_AA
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
