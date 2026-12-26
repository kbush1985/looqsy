# LOOQ try-on worker (RunPod Serverless)

Runs the confirmed pilot try-on model (manuscript v0.19 decision 11) and is hosted as decided in
v0.20 decision 12. Plan: "Hosting the LOOQ try-on model: plan and costs".

- Model: `Qwen/Qwen-Image-Edit-2511` from the endpoint's RunPod model cache (set the endpoint's
  **Model** field to that repo), plus the 8-step Lightning adapter baked into the image.
- GPU: 80 GB (A100, H100 fallback). Workers 0–2, idle timeout 60 s, FlashBoot on.
- Input/output: see the docstring in `handler.py`. The app sends signed storage URLs; the worker
  uploads the result to a signed PUT URL and RunPod calls the app's callback.
- Parser: Google MediaPipe hair + selfie-multiclass segmenters (Apache 2.0), `PARSER_BACKEND=mediapipe`
  (the image default). The Experiment 002 CelebAMask-HQ parser is research-only and kept for comparison only.

## Tested on an A100 pod, 20 Dec 2026 (hosting steps 4a and 5)

- Worker code vs Experiment 002 (11 candidates x 5 looks, seed 0): 50 of 55 near-identical (mean pixel
  difference 1-4 of 255); 5 differ in braid or wave detail only, same style and quality (newer library versions).
  Hair-only references rebuilt by `prep.py` match the scored ones (difference 0.1 of 255).
- MediaPipe parser vs CelebA parser: glasses decision the same for 11 of 11 candidates; hair masks agree
  0.74-0.95 IoU, except the braid look L1 (0.55: MediaPipe keeps more of the long braids). Re-made 55 images
  keep the same looks. MediaPipe let some backdrop into the L3 reference, which is why each look's reference
  is checked by a person at `/admin/looks`.
- Part-line touch-up with MediaPipe made smudges on 3 puff images (3,400-7,300 px); real lines are
  1,300-2,300 px, so the touch-up now skips anything over 3,000 px.
- Start-up: weights 37 s from a warm local disk; the Lightning adapter is merged directly (1 s, was 144 s
  through diffusers/peft; same images). Generation 14-16 s per image.

## Reference modes (`prepare_look`)

- `scored` (default), `tight` (backdrop or jewellery leaking in), `hairline` (the look photo's skin showing
  along the hairline). Tested 26 Dec 2026 on the live model with the silver pixie, 11 test photos: an orange
  rim measured on 4 of 11 results with `scored` and on none that could be seen with `hairline`.

Local check on a GPU pod: `python -c "import handler; print(handler.handler({'input': {...}}))"`.
