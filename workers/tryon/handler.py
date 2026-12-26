"""RunPod Serverless handler for LOOQ try-ons.

Actions (input.action):
  "tryon" (default)
    selfie_url        signed GET URL for the client's selfie
    hair_ref_url      signed GET URL for the look's prepared hair-only reference
    description       the look's checked written description (decision 11)
    extra             optional look-specific prompt text (decision 10, e.g. the puff's no-part line)
    touchup           optional bool: run the part-line touch-up (decision 10 fallback)
    seed              optional int, default 0
    upload_url        optional signed PUT URL; the result is uploaded there as image/png.
                      Without it, the result comes back as base64 (tests only).
  "prepare_look"
    look_url, upload_url, mode ("scored" | "tight" | "hairline")  -> hair-only reference for a catalogue look
Selfies and results are never written to disk; nothing is kept after the job.
"""
import base64
import io
import time
import requests
import runpod
from PIL import Image

from parsing import parse, wears_glasses
from prep import hair_only
from generate import build_prompt, generate, load
from touchup import touchup

TIMEOUT = 30


def fetch(url: str) -> Image.Image:
    if url.startswith("data:"):  # tests only: inline images (data:image/...;base64,...)
        return Image.open(io.BytesIO(base64.b64decode(url.split(",", 1)[1]))).convert("RGB")
    r = requests.get(url, timeout=TIMEOUT)
    r.raise_for_status()
    return Image.open(io.BytesIO(r.content)).convert("RGB")


def deliver(im: Image.Image, upload_url: str | None) -> dict:
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    data = buf.getvalue()
    if upload_url:
        r = requests.put(upload_url, data=data, headers={"Content-Type": "image/png"}, timeout=TIMEOUT)
        r.raise_for_status()
        return {"uploaded": True, "bytes": len(data)}
    return {"uploaded": False, "image_base64": base64.b64encode(data).decode()}


def tryon(inp: dict) -> dict:
    t0 = time.time()
    selfie, ref = fetch(inp["selfie_url"]), fetch(inp["hair_ref_url"])
    glasses = wears_glasses(parse(selfie))
    prompt = build_prompt(inp["description"], glasses, inp.get("extra", ""), inp.get("subject", "woman"))
    t1 = time.time()
    out = generate(selfie, ref, prompt, int(inp.get("seed", 0)))
    t2 = time.time()
    line_px = 0
    if inp.get("touchup"):
        out, line_px = touchup(out)
    res = deliver(out, inp.get("upload_url"))
    res.update(glasses=glasses, touchup_px=line_px, model="Qwen/Qwen-Image-Edit-2511+Lightning-8step",
               timing={"prep_s": round(t1 - t0, 2), "generate_s": round(t2 - t1, 2), "total_s": round(time.time() - t0, 2)})
    return res


def prepare_look(inp: dict) -> dict:
    ref = hair_only(fetch(inp["look_url"]), inp.get("mode", "scored"))
    return deliver(ref, inp.get("upload_url"))


def handler(job):
    inp = job["input"]
    try:
        if inp.get("action", "tryon") == "prepare_look":
            return prepare_look(inp)
        return tryon(inp)
    except Exception as e:  # report a clean error to the app; RunPod marks the job failed
        return {"error": f"{type(e).__name__}: {e}"}


if __name__ == "__main__":
    load()  # load weights once per worker, before taking jobs
    runpod.serverless.start({"handler": handler})
