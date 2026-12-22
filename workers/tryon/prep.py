"""Per-look preparation: build the hair-only reference (everything but the hair greyed out)."""
import numpy as np
from PIL import Image, ImageFilter
from parsing import parse, HAIR, EARRING


def hair_only(ref: Image.Image, mode: str = "scored") -> Image.Image:
    """mode "scored": the Experiment 002 method (hair mask widened by 9 px, soft edge).
    mode "tight": the method used to fix the puff (no widening, slight erosion), for looks whose
    background or jewellery leaks through. Earrings are always kept out of the mask."""
    a = np.array(ref.convert("RGB"))
    lab = parse(ref)
    hair = (lab == HAIR) & (lab != EARRING)
    m = Image.fromarray((hair * 255).astype("uint8"))
    if mode == "tight":
        m = m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.5))
    else:
        m = m.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(3))
    al = np.array(m)[..., None] / 255.0
    return Image.fromarray((a * al + 128 * (1 - al)).astype("uint8"))
