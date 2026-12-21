// Shrinks photos in the browser before upload. Vercel rejects requests over 4.5 MB, which is
// smaller than many phone photos, and nothing in the app needs more than MAX_EDGE pixels.
const MAX_EDGE = 2048;
const LEAVE_ALONE_BYTES = 2 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // leaves room for the other form fields

async function shrink(file: File): Promise<File> {
  if (file.size <= LEAVE_ALONE_BYTES) return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Not an image this browser can read. If it fits, let the server decide and explain.
    if (file.size <= MAX_UPLOAD_BYTES) return file;
    throw new Error("We couldn't read this photo. Please try a different JPEG, PNG or WebP photo.");
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fff'; // JPEG has no transparency
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  }
  bitmap.close();
  for (const quality of ctx ? [0.9, 0.8, 0.6] : []) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob && blob.size <= MAX_UPLOAD_BYTES) {
      return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
    }
  }
  throw new Error("We couldn't make this photo small enough to upload. Please try a different one.");
}

// Returns a copy of the form data with every photo in it shrunk. Other fields are unchanged.
export async function shrinkPhotos(fd: FormData): Promise<FormData> {
  const out = new FormData();
  for (const [name, value] of fd) out.append(name, value instanceof File ? await shrink(value) : value);
  return out;
}
