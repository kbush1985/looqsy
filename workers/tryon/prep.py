"""Per-look preparation: build the hair-only reference (everything but the hair greyed out)."""
import cv2
import numpy as np
from PIL import Image, ImageFilter
from parsing import parse, HAIR, EARRING, SKIN


def hair_only(ref: Image.Image, mode: str = "scored") -> Image.Image:
    """mode "scored": the Experiment 002 method (hair mask widened by 9 px, soft edge).
    mode "tight": the method used to fix the puff (no widening, slight erosion), for looks whose
    background or jewellery leaks through.
    mode "hairline": "scored", but the look photo's skin showing through at the hairline is removed
    (tinted strands go to the hair's own colour, bare skin fades out) and stray specks are dropped. For looks that leave a skin-coloured rim on clients
    with a different skin tone (Experiment 005, the silver pixie). Not the default: it can dull lighter
    streaks right next to the face. Earrings are always kept out of the mask."""
    a = np.array(ref.convert("RGB"))
    lab = parse(ref)
    hair = (lab == HAIR) & (lab != EARRING)
    keep = 1.0
    if mode == "hairline":
        hair = drop_specks(hair)
        a, keep = remove_skin_tint(a, hair, lab == SKIN)
    m = Image.fromarray((hair * 255).astype("uint8"))
    if mode == "tight":
        m = m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.5))
    else:
        m = m.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(3))
    al = (np.array(m) / 255.0 * keep)[..., None]
    return Image.fromarray((a * al + 128 * (1 - al)).astype("uint8"))


def drop_specks(hair: np.ndarray, min_share: float = 0.003) -> np.ndarray:
    """Removes separate bits of the hair mask smaller than min_share of its largest piece."""
    n, pieces, stats, _ = cv2.connectedComponentsWithStats(hair.astype("uint8"))
    if n < 3:
        return hair
    area = stats[:, cv2.CC_STAT_AREA].copy()
    area[0] = 0
    return (area >= min_share * area.max())[pieces]


def remove_skin_tint(a: np.ndarray, hair: np.ndarray, skin: np.ndarray):
    """Shifts skin-coloured pixels beside the face to the hair's own colour. Lightness is kept, so fine
    strands at the hairline survive. Returns the photo and how much of each pixel to keep: bare skin fades
    out, because skin merely turned grey is drawn as a dark band around the face. Returns the photo
    unchanged if there is too little to measure."""
    unchanged = a, 1.0
    if not skin.any() or not hair.any():
        return unchanged
    xs = np.where(skin)[1]
    face_w = np.percentile(xs, 98) - np.percentile(xs, 2)
    lab = cv2.cvtColor(a, cv2.COLOR_RGB2LAB).astype(np.float32)
    to_skin = cv2.distanceTransform((~skin).astype("uint8"), cv2.DIST_L2, 5)
    to_hair = cv2.distanceTransform((~hair).astype("uint8"), cv2.DIST_L2, 5)
    depth = cv2.distanceTransform(hair.astype("uint8"), cv2.DIST_L2, 5)
    band = max(8.0, 0.12 * face_w)
    forehead = skin & (to_hair < 0.15 * face_w)
    core = hair & (depth > 0.03 * face_w) & (to_skin > band)
    if forehead.sum() < 100 or core.sum() < 100:
        return unchanged
    skin_ab, hair_ab = np.median(lab[forehead][:, 1:], 0), np.median(lab[core][:, 1:], 0)
    v = skin_ab - hair_ab
    d2 = float(v @ v)
    if d2 < 25:  # hair and skin are nearly the same colour, so there is nothing to separate
        return unchanged
    # How skin-coloured each pixel is: 0 = the hair's colour, 1 = the skin's.
    t = cv2.GaussianBlur(np.clip(((lab[..., 1:] - hair_ab) @ v) / d2, 0, 1).astype(np.float32), (0, 0), 1)
    near = np.clip(2 - 2 * to_skin / band, 0, 1)
    k = (np.clip(2 * t, 0, 1) * near)[..., None]
    lab[..., 1:] = lab[..., 1:] * (1 - k) + hair_ab * k
    keep = 1 - np.clip((t - 0.35) / 0.35, 0, 1) * near
    return cv2.cvtColor(np.clip(lab, 0, 255).astype("uint8"), cv2.COLOR_LAB2RGB), keep
