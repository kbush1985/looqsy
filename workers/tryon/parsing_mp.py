"""Commercial-use parser (hosting step 5): Google MediaPipe segmenters, both Apache 2.0.

- hair_segmenter.tflite (512x512): hair vs background
- selfie_multiclass_256x256.tflite: background, hair, body skin, face skin, clothes, accessories

parse() returns a label map in the same CelebAMask-HQ numbering the rest of the worker uses, so prep,
glasses detection and the part-line touch-up don't change:
  1 skin (face skin), 3 eyeglasses (accessory pixels across the upper face), 6 brows (an estimated band,
  MediaPipe has no brow class), 13 hair, 15 other accessories (earrings, hats).
"""
import os
import numpy as np
from PIL import Image
import mediapipe as mp
from mediapipe.tasks.python import BaseOptions, vision

MODELS = os.environ.get("MP_MODELS", "/opt/models")
HAIR_MODE = os.environ.get("MP_HAIR", "union")  # "hair" | "multiclass" | "union"
SKIN, GLASSES, L_BROW, R_BROW, HAIR, EARRING = 1, 3, 6, 7, 13, 15
_seg = {}


def _segmenter(name: str):
    if name not in _seg:
        opts = vision.ImageSegmenterOptions(
            base_options=BaseOptions(model_asset_path=f"{MODELS}/{name}"),
            output_category_mask=True, output_confidence_masks=True)
        _seg[name] = vision.ImageSegmenter.create_from_options(opts)
    return _seg[name]


def _run(name: str, a: np.ndarray):
    r = _segmenter(name).segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(a)))
    h, w = a.shape[:2]
    return (r.category_mask.numpy_view().reshape(h, w).copy(),
            [c.numpy_view().reshape(h, w).copy() for c in r.confidence_masks])


def parse(im: Image.Image) -> np.ndarray:
    a = np.array(im.convert("RGB"))
    cat, _ = _run("selfie_multiclass_256x256.tflite", a)
    lab = np.zeros(cat.shape, np.uint8)
    face = cat == 3
    lab[face] = SKIN
    hair_mc = cat == 1
    if HAIR_MODE == "multiclass":
        hair = hair_mc
    else:
        _, conf = _run("hair_segmenter.tflite", a)
        hair_hs = conf[-1] > 0.5
        hair = hair_hs if HAIR_MODE == "hair" else (hair_hs | hair_mc)
    acc = cat == 5
    lab[acc] = EARRING
    if face.any():
        ys, xs = np.where(face)
        top, bot = ys.min(), ys.max()
        x0, x1 = np.percentile(xs, 5), np.percentile(xs, 95)
        h = bot - top
        # Glasses: accessory pixels across the eye band of the face.
        band = np.zeros_like(face)
        band[int(top + 0.15 * h):int(top + 0.6 * h), int(x0):int(x1) + 1] = True
        lab[acc & band] = GLASSES
        # Brows: MediaPipe has no brow class; mark a thin band about a third of the way down the face.
        yb = int(top + 0.3 * h)
        brow = np.zeros_like(face)
        brow[yb:yb + 4, int(x0):int(x1) + 1] = True
        lab[brow & face] = L_BROW
    lab[hair & (lab != GLASSES)] = HAIR
    return lab


def wears_glasses(lab: np.ndarray) -> bool:
    return int((lab == GLASSES).sum()) > float(os.environ.get("MP_GLASSES_PX", 300)) * lab.size / (1024 * 768)
