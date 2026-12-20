# LOOQ try-on worker (RunPod Serverless)

Runs the confirmed pilot try-on model (manuscript v0.19 decision 11) and is hosted as decided in
v0.20 decision 12. Plan: "Hosting the LOOQ try-on model: plan and costs".

- Model: `Qwen/Qwen-Image-Edit-2511` from the endpoint's RunPod model cache (set the endpoint's
  **Model** field to that repo), plus the 8-step Lightning adapter baked into the image.
- GPU: 80 GB (A100, H100 fallback). Workers 0–2, idle timeout 60 s, FlashBoot on.
- Input/output: see the docstring in `handler.py`. The app sends signed storage URLs; the worker
  uploads the result to a signed PUT URL and RunPod calls the app's callback.
- Before launch, replace the research-licensed face parser in `parsing.py` (hosting step 5).

Local check on a GPU pod: `python -c "import handler; print(handler.handler({'input': {...}}))"`.
