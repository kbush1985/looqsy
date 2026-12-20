# LOOQ try-on worker for RunPod Serverless (manuscript decisions 11 and 12).
# Model weights for Qwen/Qwen-Image-Edit-2511 come from the endpoint's RunPod model cache
# (/runpod-volume/huggingface-cache), so they are not in this image. The Lightning adapter and the
# face parser are small and baked in at build time.
FROM runpod/pytorch:1.4.1-cu1281-torch280-ubuntu2404

ENV PYTHONUNBUFFERED=1 \
    HF_HUB_DISABLE_TELEMETRY=1 \
    BAKED_HF_HOME=/opt/hf

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Small weights baked into the image: 8-step Lightning adapter (Apache 2.0) and the face parser.
RUN HF_HOME=/opt/hf python -c "from huggingface_hub import hf_hub_download, snapshot_download; \
hf_hub_download('lightx2v/Qwen-Image-Edit-2511-Lightning', 'Qwen-Image-Edit-2511-Lightning-8steps-V1.0-bf16.safetensors'); \
snapshot_download('jonathandinu/face-parsing', allow_patterns=['*.json', '*.safetensors'])"

COPY *.py ./
CMD ["python", "-u", "handler.py"]
