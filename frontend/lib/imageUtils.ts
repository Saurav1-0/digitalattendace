/**
 * Utility for client-side image compression and normalization.
 * Prevents Firebase Hosting 10MB payload rejection and Cloud Run memory exhaustion
 * by downscaling high-resolution camera photos (e.g., 12-48MP smartphone photos)
 * into lightweight, high-fidelity Full HD JPEGs before uploading.
 */

export async function compressImageForUpload(
  file: File,
  maxDimension = 1920,
  quality = 0.85
): Promise<File> {
  // If it's already a small JPEG (< 400KB), return as is
  if (file.size <= 400 * 1024 && (file.type === "image/jpeg" || file.type === "image/jpg")) {
    return file;
  }

  // Only attempt compression in browser environments
  if (typeof window === "undefined" || typeof document === "undefined") {
    return file;
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Calculate aspect-ratio preserving dimensions
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }

        // Draw image (browser handles EXIF rotation for camera photos)
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file);
              return;
            }
            // Ensure filename ends with .jpg
            const baseName = file.name.replace(/\.[^.]+$/, "");
            const normalizedName = `${baseName}.jpg`;
            const compressedFile = new File([blob], normalizedName, {
              type: "image/jpeg",
              lastModified: Date.now(),
            });
            resolve(compressedFile);
          },
          "image/jpeg",
          quality
        );
      };
      img.onerror = () => {
        resolve(file);
      };
      img.src = e.target?.result as string;
    };
    reader.onerror = () => {
      resolve(file);
    };
    reader.readAsDataURL(file);
  });
}
