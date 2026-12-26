const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_RAW_BYTES = 12 * 1024 * 1024; // 12 MB before compression

export function validateImageFile(file) {
  if (!file) return 'No file selected.';
  if (!ALLOWED_TYPES.includes(file.type)) {
    return 'Please upload a JPEG, PNG, or WebP photo.';
  }
  if (file.size > MAX_RAW_BYTES) {
    return 'Photo is too large (max 12 MB).';
  }
  return null;
}

export function compressImageFile(file, { maxWidth = 1200, maxHeight = 900, quality = 0.82 } = {}) {
  return new Promise((resolve, reject) => {
    const err = validateImageFile(file);
    if (err) {
      reject(new Error(err));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        let { width, height } = img;
        const scale = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Encode as JPEG for compact, universally compatible storage
        const outputType = 'image/jpeg';
        const dataUrl = canvas.toDataURL(outputType, quality);
        const base64 = dataUrl.split(',')[1] || '';
        const sizeBytes = Math.round((base64.length * 3) / 4);

        resolve({
          base64,
          mimeType: outputType,
          previewUrl: dataUrl,
          sizeBytes,
          width,
          height,
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
