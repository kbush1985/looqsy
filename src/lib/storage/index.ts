import 'server-only';
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdir, writeFile, rm, readFile } from 'node:fs/promises';
import path from 'node:path';

// Private image storage. Nothing is public: reads go through short-lived signed URLs.
// STORAGE_DRIVER=s3 works with AWS S3, Cloudflare R2 or any S3-compatible store.
// STORAGE_DRIVER=local writes to .data/uploads for development only.
export type Folder = 'selfies' | 'looks' | 'results' | 'outcomes';

export interface Storage {
  put(folder: Folder, body: Buffer, contentType: string): Promise<string>;
  get(key: string): Promise<{ body: Buffer; contentType: string }>;
  signedUrl(key: string, ttlSeconds?: number): Promise<string>;
  remove(key: string): Promise<void>;
  // Lets an outside worker (the RunPod try-on worker) upload straight to a chosen key. s3 only.
  signedPutUrl(key: string, contentType: string, ttlSeconds?: number): Promise<string>;
}

const extFor = (ct: string) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as Record<string, string>)[ct] ?? 'bin';
const newKey = (folder: Folder, ct: string) => `${folder}/${randomUUID()}.${extFor(ct)}`;

function s3Storage(): Storage {
  const bucket = process.env.S3_BUCKET!;
  const client = new S3Client({
    region: process.env.S3_REGION ?? 'auto',
    endpoint: process.env.S3_ENDPOINT || undefined,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
  });
  return {
    async put(folder, body, contentType) {
      const key = newKey(folder, contentType);
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
      return key;
    },
    async get(key) {
      const r = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return { body: Buffer.from(await r.Body!.transformToByteArray()), contentType: r.ContentType ?? 'application/octet-stream' };
    },
    signedUrl: (key, ttl = 600) => getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: ttl }),
    async remove(key) { await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })); },
    signedPutUrl: (key, contentType, ttl = 1800) =>
      getSignedUrl(client, new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }), { expiresIn: ttl }),
  };
}

// Local driver: files on disk, served by /api/files with an HMAC-signed, expiring token.
const root = path.join(process.cwd(), '.data', 'uploads');
const secret = () => process.env.FILE_URL_SECRET ?? 'dev-only-secret';
export function signLocal(key: string, exp: number) {
  return createHmac('sha256', secret()).update(`${key}:${exp}`).digest('hex');
}
export function verifyLocal(key: string, exp: number, sig: string) {
  if (Date.now() / 1000 > exp) return false;
  const a = Buffer.from(signLocal(key, exp)), b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}
function localStorage(): Storage {
  const safe = (key: string) => {
    const p = path.join(root, key);
    if (!p.startsWith(root + path.sep)) throw new Error('bad key');
    return p;
  };
  return {
    async put(folder, body, contentType) {
      const key = newKey(folder, contentType);
      await mkdir(path.join(root, folder), { recursive: true });
      await writeFile(safe(key), body);
      return key;
    },
    async get(key) {
      const ext = key.split('.').pop();
      const ct = ({ jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as Record<string, string>)[ext ?? ''] ?? 'application/octet-stream';
      return { body: await readFile(safe(key)), contentType: ct };
    },
    async signedUrl(key, ttl = 600) {
      const exp = Math.floor(Date.now() / 1000) + ttl;
      return `/api/files?key=${encodeURIComponent(key)}&exp=${exp}&sig=${signLocal(key, exp)}`;
    },
    async remove(key) { await rm(safe(key), { force: true }); },
    async signedPutUrl() {
      throw new Error('The RunPod try-on worker needs STORAGE_DRIVER=s3 (R2): it cannot reach local files');
    },
  };
}

export const storage: Storage = process.env.STORAGE_DRIVER === 's3' ? s3Storage() : localStorage();
export const isLocalStorage = process.env.STORAGE_DRIVER !== 's3';

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
