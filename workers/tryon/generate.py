"""Try-on generation with the confirmed baseline (manuscript decision 11):
Qwen-Image-Edit-2511 + 8-step Lightning adapter, steps 8, true_cfg 1.0, round 2 prompt."""
import os
import time
import torch
from PIL import Image
from diffusers import QwenImageEditPlusPipeline

MODEL = os.environ.get("TRYON_MODEL", "Qwen/Qwen-Image-Edit-2511")
LORA_REPO = "lightx2v/Qwen-Image-Edit-2511-Lightning"
LORA_FILE = "Qwen-Image-Edit-2511-Lightning-8steps-V1.0-bf16.safetensors"
RUNPOD_CACHE = "/runpod-volume/huggingface-cache/hub"

PROMPT = ("Replace only the hairstyle of the {subject} in image 1 with the hairstyle shown in image 2. Target hairstyle: {desc} "
          "Match the hair in image 2 exactly, including its length, volume, shape and natural hair color; ignore any colored lighting in image 2. "
          "Keep everything else from image 1 unchanged: the same face, identity, skin tone, facial features, makeup, expression, "
          "head pose, camera angle, clothing, jewelry, body and background. {glasses} Photorealistic phone photo.")
GLASSES_ON = "She is wearing her own glasses; keep them exactly."
GLASSES_OFF = "She is not wearing glasses; do not add glasses or any new accessories."

_pipe = None


@torch.no_grad()
def merge_lightning(transformer) -> int:
    """Adds the 8-step Lightning adapter straight into the transformer weights on the GPU
    (W += alpha/rank * up @ down). Tested 20 Dec 2026: same images as diffusers' load_lora_weights +
    fuse_lora (PSNR 37-41 dB, the same as run-to-run noise), but about 1 s instead of 144 s at start-up."""
    from huggingface_hub import hf_hub_download
    from safetensors.torch import load_file
    cache = os.environ.get("BAKED_HF_HOME", "/opt/hf") + "/hub"
    try:  # baked into the image, so no network call at start-up
        path = hf_hub_download(LORA_REPO, LORA_FILE, cache_dir=cache, local_files_only=True)
    except Exception:
        path = hf_hub_download(LORA_REPO, LORA_FILE, cache_dir=cache)
    sd = load_file(path, device="cuda")
    mods = dict(transformer.named_modules())
    n = 0
    for k in sd:
        if not k.endswith(".lora_down.weight"):
            continue
        name = k[: -len(".lora_down.weight")]
        down, up = sd[k].float(), sd[name + ".lora_up.weight"].float()
        alpha = sd.get(name + ".alpha")
        scale = float(alpha) / down.shape[0] if alpha is not None else 1.0
        w = mods[name].weight
        w.add_((scale * (up @ down)).to(w.dtype))
        n += 1
    if n != 720:
        raise RuntimeError(f"Lightning adapter merged {n} layers, expected 720")
    return n


def load():
    global _pipe
    if _pipe is None:
        # Prefer the endpoint's RunPod model cache; fall back to downloading (pods, local tests).
        kw = {"cache_dir": RUNPOD_CACHE, "local_files_only": True} if os.path.isdir(RUNPOD_CACHE) else {}
        t0 = time.time()
        pipe = QwenImageEditPlusPipeline.from_pretrained(MODEL, torch_dtype=torch.bfloat16, **kw).to("cuda")
        t1 = time.time()
        merge_lightning(pipe.transformer)
        print(f"load: weights {t1 - t0:.1f}s, lightning adapter {time.time() - t1:.1f}s", flush=True)
        pipe.set_progress_bar_config(disable=True)
        _pipe = pipe
    return _pipe


def fit(im: Image.Image, long_side: int = 1024) -> Image.Image:
    im = im.convert("RGB")
    s = long_side / max(im.size)
    if s < 1:
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    return im


def build_prompt(description: str, glasses: bool, extra: str = "", subject: str = "woman") -> str:
    p = PROMPT.format(subject=subject, desc=description.strip(), glasses=GLASSES_ON if glasses else GLASSES_OFF)
    return f"{p} {extra.strip()}".strip()


def generate(selfie: Image.Image, hair_ref: Image.Image, prompt: str, seed: int = 0) -> Image.Image:
    pipe = load()
    selfie, hair_ref = fit(selfie), fit(hair_ref)
    return pipe(image=[selfie, hair_ref], prompt=prompt, negative_prompt=" ", true_cfg_scale=1.0,
                num_inference_steps=8, guidance_scale=1.0, generator=torch.Generator("cuda").manual_seed(seed),
                num_images_per_prompt=1, height=selfie.height // 16 * 16, width=selfie.width // 16 * 16).images[0]
