'use client';
import { useRef, useState } from 'react';

type Photo = { url: string; label: string; alt: string };

// Covers a photo with a button that opens it full screen, uncropped. Put it inside a `relative` box.
// `photos[start]` opens first; the others are one tap away, in the same spot, so they are easy to compare.
export function FullScreenPhotos({ photos, start }: { photos: Photo[]; start: number }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState<number | null>(null);
  const photo = current === null ? undefined : photos[current];

  return (
    <>
      <button
        type="button"
        aria-label={`View full screen: ${photos[start].label}`}
        onClick={() => { setCurrent(start); dialogRef.current?.showModal(); }}
        className="absolute inset-0 z-1 cursor-zoom-in rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
      >
        <span aria-hidden className="absolute right-2 bottom-2 flex size-8 items-center justify-center rounded-full bg-black/55 text-white">
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
          </svg>
        </span>
      </button>
      <dialog
        ref={dialogRef}
        aria-label="Full screen photo"
        onClose={() => setCurrent(null)}
        className="m-0 h-dvh max-h-none w-full max-w-none flex-col bg-black text-white open:flex"
      >
        <div className="flex justify-end p-3">
          <button type="button" autoFocus onClick={() => dialogRef.current?.close()} className="rounded-full bg-white/15 px-4 py-2 text-sm font-medium">Close</button>
        </div>
        <div className="min-h-0 flex-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo && <img src={photo.url} alt={photo.alt} className="size-full object-contain" />}
        </div>
        <div className="flex min-h-16 items-center justify-center gap-2 p-3">
          {photos.length > 1 && photos.map((p, i) => (
            <button
              key={p.label}
              type="button"
              aria-pressed={i === current}
              onClick={() => setCurrent(i)}
              className={`rounded-full px-5 py-2 text-sm font-medium ${i === current ? 'bg-white text-neutral-900' : 'bg-white/15'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </dialog>
    </>
  );
}
