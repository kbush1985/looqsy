# LOOQ try-on worker for RunPod Serverless (manuscript decisions 11 and 12).
# Build from the repository root (RunPod GitHub builds use the root as context):
#   docker build -f workers/tryon/Dockerfile .
# Model weights for Qwen/Qwen-Image-Edit-2511 come from the endpoint's RunPod model cache
# (/runpod-volume/huggingface-cache), so they are not in this image. The Lightning adapter and the
# face parser are small and baked in at build time.
FROM runpod/pytorch:1.4.1-cu1281-torch280-ubuntu2404

ENV PYTHONUNBUFFERED=1 \
    HF_HUB_DISABLE_TELEMETRY=1 \
    PATH=/opt/venv/bin:$PATH \
    BAKED_HF_HOME=/opt/hf \
    PARSER_BACKEND=mediapipe \
    MP_MODELS=/opt/models

# MediaPipe's segmenters need EGL/GLES libraries even when they run on the CPU.
RUN apt-get update && apt-get install -y --no-install-recommends libegl1 libgles2 libgl1 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY workers/tryon/requirements.txt .
# A venv on top of the base image's packages (keeps its CUDA torch) so pip never has to remove
# Debian-installed packages such as cryptography. Same setup as the 20 Dec pod test.
RUN python3 -m venv --system-site-packages /opt/venv && \
    /opt/venv/bin/pip install --no-cache-dir -r requirements.txt

# Google MediaPipe hair and selfie-multiclass segmenters (Apache 2.0): the commercial-use parser (step 5).
RUN mkdir -p /opt/models && cd /opt/models && \
    curl -fsSLO https://storage.googleapis.com/mediapipe-models/image_segmenter/hair_segmenter/float32/latest/hair_segmenter.tflite && \
    curl -fsSLO https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite

# Small weights baked into the image: 8-step Lightning adapter (Apache 2.0) and the Experiment 002 face parser
# (research-only licence; kept for comparison only, not used when PARSER_BACKEND=mediapipe).
RUN HF_HOME=/opt/hf python -c "from huggingface_hub import hf_hub_download, snapshot_download; \
hf_hub_download('lightx2v/Qwen-Image-Edit-2511-Lightning', 'Qwen-Image-Edit-2511-Lightning-8steps-V1.0-bf16.safetensors'); \
snapshot_download('jonathandinu/face-parsing', allow_patterns=['*.json', '*.safetensors'])"

COPY workers/tryon/*.py ./
CMD ["python", "-u", "handler.py"]
