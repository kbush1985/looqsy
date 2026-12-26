import 'server-only';
import sharp from 'sharp';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from '@/lib/storage';

// Validates an uploaded image from a form and returns a clean copy to store.
// Checks the declared type and the file's magic bytes.
export async function readImage(value: FormDataEntryValue | null): Promise<{ body: Buffer; contentType: string }> {
  if (!(value instanceof File) || value.size === 0) throw new Error('Please choose a photo.');
  if (value.size > MAX_IMAGE_BYTES) throw new Error('Photos must be 10 MB or smaller.');
  const body = Buffer.from(await value.arrayBuffer());
  const sniffed =
    body[0] === 0xff && body[1] === 0xd8 ? 'image/jpeg'
    : body.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'image/png'
    : body.subarray(0, 4).toString() === 'RIFF' && body.subarray(8, 12).toString() === 'WEBP' ? 'image/webp'
    : null;
  if (!sniffed || !ALLOWED_IMAGE_TYPES.includes(sniffed)) throw new Error('Please upload a JPEG, PNG or WebP photo.');
  return { body: await stripMetadata(body, sniffed), contentType: sniffed };
}

// Re-encodes the photo so nothing the camera saved with it is kept: location, time, device, thumbnails.
// sharp drops all metadata unless asked to keep it. Rotation lives in that metadata, so apply it to the
// pixels first; colors are converted to sRGB for the same reason.
export async function stripMetadata(body: Buffer, contentType: string): Promise<Buffer> {
  const img = sharp(body).autoOrient();
  try {
    if (contentType === 'image/png') return await img.png().toBuffer();
    if (contentType === 'image/webp') return await img.webp({ quality: 92 }).toBuffer();
    return await img.jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toBuffer();
  } catch {
    throw new Error("We couldn't read this photo. Please try a different one.");
  }
}

// The try-on model zooms in, or draws a different face, when the client's photo is small (tested 26 Dec 2026:
// 200 to 512 px went wrong, the same photos enlarged to 1024 px came out right). The worker only ever shrinks
// photos to 1024 px, so enlarge smaller ones here. This can't add detail the photo doesn't have.
const TRYON_EDGE = 1024;
export async function enlargeSmallSelfie(img: { body: Buffer; contentType: string }): Promise<{ body: Buffer; contentType: string }> {
  const { width, height } = await sharp(img.body).metadata();
  if (Math.max(width, height) >= TRYON_EDGE) return img;
  const body = await sharp(img.body)
    .resize({ width: TRYON_EDGE, height: TRYON_EDGE, fit: 'inside', kernel: 'lanczos3' })
    .flatten({ background: '#fff' }) // JPEG has no transparency
    .jpeg({ quality: 92, chromaSubsampling: '4:4:4' })
    .toBuffer();
  return { body, contentType: 'image/jpeg' };
}
