"""Face parsing used to build hair-only references, detect glasses and find part lines.

Labels follow CelebAMask-HQ as used by jonathandinu/face-parsing:
1 skin, 3 eyeglasses, 6/7 brows, 13 hair, 15 earrings.
NOTE: this parser was trained on CelebAMask-HQ, which is licensed for research only. Hosting step 5
replaces it with a commercial-use segmenter before launch (manuscript decision 12).
"""
import os
import numpy as np
import torch
from PIL import Image
from transformers import SegformerImageProcessor, SegformerForSemanticSegmentation

# PARSER_BACKEND=mediapipe (Apache 2.0, step 5) or celeba (Experiment 002's parser, research-only licence).
BACKEND = os.environ.get("PARSER_BACKEND", "celeba")
PARSER = os.environ.get("FACE_PARSER", "jonathandinu/face-parsing")
SKIN, GLASSES, L_BROW, R_BROW, HAIR, EARRING = 1, 3, 6, 7, 13, 15

_proc = _model = None


def _load():
    global _proc, _model
    if _model is None:
        cache = os.environ.get("BAKED_HF_HOME", "/opt/hf") + "/hub"
        _proc = SegformerImageProcessor.from_pretrained(PARSER, cache_dir=cache)
        _model = SegformerForSemanticSegmentation.from_pretrained(PARSER, cache_dir=cache).to("cuda").eval()
    return _proc, _model


@torch.no_grad()
def parse(im: Image.Image) -> np.ndarray:
    proc, model = _load()
    logits = model(**{k: v.to("cuda") for k, v in proc(images=im, return_tensors="pt").items()}).logits
    logits = torch.nn.functional.interpolate(logits, size=im.size[::-1], mode="bilinear", align_corners=False)
    return logits.argmax(1)[0].byte().cpu().numpy()


def wears_glasses(lab: np.ndarray) -> bool:
    # Experiment 002 used "more than 300 glasses pixels" on photos about 1024 px tall; scale by area.
    return int((lab == GLASSES).sum()) > 300 * lab.size / (1024 * 768)


if BACKEND == "mediapipe":
    from parsing_mp import parse, wears_glasses  # noqa: F811,E402
