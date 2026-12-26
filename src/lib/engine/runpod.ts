import 'server-only';
import type { AsyncTryOnProvider, TryOnJobState } from './types';

// RunPod Serverless endpoint running workers/tryon (decision 12). Set:
//   RUNPOD_ENDPOINT_ID       the endpoint id from the RunPod console
//   RUNPOD_API_KEY           a key restricted to that endpoint
//   RUNPOD_COST_PER_SEC_MICROS  optional, for the generation ledger (default: A100 80GB at $2.99/hr)
type RunpodStatus = 'IN_QUEUE' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'CANCELLED' | 'TIMED_OUT';
export type RunpodJob = {
  id: string;
  status: RunpodStatus;
  output?: { error?: string; uploaded?: boolean; model?: string; [k: string]: unknown };
  error?: string;
  executionTime?: number;
};

async function call<T>(path: string, body?: unknown): Promise<T> {
  const id = process.env.RUNPOD_ENDPOINT_ID;
  const key = process.env.RUNPOD_API_KEY;
  if (!id || !key) throw new Error('RUNPOD_ENDPOINT_ID and RUNPOD_API_KEY must be set');
  const res = await fetch(`https://api.runpod.ai/v2/${id}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`RunPod ${path.split('/')[1]} failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<T>;
}

export const runpodApi = {
  run: (input: Record<string, unknown>, webhook?: string) => call<RunpodJob>('/run', webhook ? { input, webhook } : { input }),
  runsync: (input: Record<string, unknown>) => call<RunpodJob>('/runsync', { input }),
  status: (jobId: string) => call<RunpodJob>(`/status/${encodeURIComponent(jobId)}`),
  cancel: (jobId: string) => call<RunpodJob>(`/cancel/${encodeURIComponent(jobId)}`, {}),
};

// Maps a RunPod job to the app's job state. A worker-side error comes back as output.error.
export function jobState(job: RunpodJob): TryOnJobState {
  if (job.status === 'IN_QUEUE' || job.status === 'IN_PROGRESS') return { state: 'pending' };
  if (job.status === 'COMPLETED' && job.output && !job.output.error && job.output.uploaded) {
    const perSec = Number(process.env.RUNPOD_COST_PER_SEC_MICROS ?? 831);
    return {
      state: 'succeeded',
      model: String(job.output.model ?? 'runpod'),
      costMicros: job.executionTime ? Math.round((job.executionTime / 1000) * perSec) : undefined,
    };
  }
  const error = job.output?.error ?? job.error ?? `RunPod job ${job.status.toLowerCase()}`;
  // Bad inputs won't improve on a retry; timeouts and worker crashes might.
  const retryable = !/HTTPError|UnidentifiedImageError|KeyError/.test(error);
  return { state: 'failed', error, retryable };
}

export const runpodProvider: AsyncTryOnProvider = {
  name: 'runpod',
  async: true,
  async submit(i) {
    const job = await runpodApi.run({
      action: 'tryon',
      selfie_url: i.selfieUrl,
      hair_ref_url: i.hairRefUrl,
      description: i.description,
      extra: i.extra ?? '',
      touchup: !!i.touchup,
      upload_url: i.uploadUrl,
    }, i.webhookUrl);
    return job.id;
  },
  async check(jobId) {
    return jobState(await runpodApi.status(jobId));
  },
  async cancel(jobId) {
    await runpodApi.cancel(jobId);
  },
};
