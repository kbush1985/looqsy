// LOOQ Engine adapter: the single interface through which the app calls a try-on model,
// so the model can be swapped as LOOQ Engine Experiment 001 results come in (manuscript ch. 09, 33).
export type TryOnInput = {
  selfie: { url: string; bytes: Buffer; contentType: string };
  look: { url: string; bytes: Buffer; contentType: string; attributes: Record<string, unknown> };
};
export type TryOnOutput = {
  image: Buffer;
  contentType: string;
  model: string;
  costMicros?: number;
};
export interface TryOnProvider {
  name: string;
  run(input: TryOnInput): Promise<TryOnOutput>;
}

// Queue-based providers (RunPod Serverless, decision 12): the app submits a job and the result
// arrives later through the webhook callback or a status check. The worker uploads the image
// straight to storage with a signed PUT URL, so no image passes back through the app.
export type TryOnJobInput = {
  selfieUrl: string;
  hairRefUrl: string; // the look's prepared, human-checked hair-only reference (decision 11)
  description: string; // the look's checked written description
  extra?: string | null; // look-specific prompt text, e.g. the puff's no-part line (decision 10)
  touchup?: boolean; // part-line touch-up fallback (decision 10)
  uploadUrl: string;
  webhookUrl?: string;
};
export type TryOnJobState =
  | { state: 'pending' }
  | { state: 'succeeded'; model: string; costMicros?: number }
  | { state: 'failed'; error: string; retryable: boolean };
export interface AsyncTryOnProvider {
  name: string;
  async: true;
  submit(input: TryOnJobInput): Promise<string>; // returns the provider's job id
  check(jobId: string): Promise<TryOnJobState>;
  cancel(jobId: string): Promise<void>;
}
