import type { TryOnProvider } from './types';

// Calls a hosted image-editing model on Replicate's HTTP API.
// The model and its input field names are configuration, because the baseline model is still open
// (manuscript ch. 21, 33). Set:
//   REPLICATE_API_TOKEN
//   REPLICATE_MODEL                 e.g. owner/model-name (an official model) or owner/model:version
//   REPLICATE_SELFIE_INPUT          input field for the person image
//   REPLICATE_LOOK_INPUT            input field for the reference hairstyle image
//   REPLICATE_PROMPT_INPUT          optional input field for a text instruction
//   REPLICATE_EXTRA_INPUT           optional JSON merged into the input
const PROMPT =
  'Change only the hairstyle of the person in the first image to match the hairstyle in the second image. ' +
  'Keep the face, identity, skin, expression, pose, clothing and background exactly the same. Photorealistic.';

const dataUrl = (b: Buffer, ct: string) => `data:${ct};base64,${b.toString('base64')}`;

export const replicateProvider: TryOnProvider = {
  name: 'replicate',
  async run({ selfie, look }) {
    const token = process.env.REPLICATE_API_TOKEN;
    const model = process.env.REPLICATE_MODEL;
    if (!token || !model) throw new Error('REPLICATE_API_TOKEN and REPLICATE_MODEL must be set');
    const input: Record<string, unknown> = {
      [process.env.REPLICATE_SELFIE_INPUT ?? 'input_image_1']: dataUrl(selfie.bytes, selfie.contentType),
      [process.env.REPLICATE_LOOK_INPUT ?? 'input_image_2']: dataUrl(look.bytes, look.contentType),
      ...(process.env.REPLICATE_EXTRA_INPUT ? JSON.parse(process.env.REPLICATE_EXTRA_INPUT) : {}),
    };
    const promptKey = process.env.REPLICATE_PROMPT_INPUT ?? 'prompt';
    if (promptKey) input[promptKey] = PROMPT;

    const [ref, version] = model.split(':');
    const url = version ? 'https://api.replicate.com/v1/predictions' : `https://api.replicate.com/v1/models/${ref}/predictions`;
    const body = version ? { version, input } : { input };
    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'wait=60' };

    let pred = await (await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) })).json();
    const deadline = Date.now() + 5 * 60_000;
    while (pred.status === 'starting' || pred.status === 'processing') {
      if (Date.now() > deadline) throw new Error('Replicate prediction timed out');
      await new Promise((r) => setTimeout(r, 2000));
      pred = await (await fetch(pred.urls.get, { headers })).json();
    }
    if (pred.status !== 'succeeded') throw new Error(`Replicate prediction ${pred.status}: ${pred.error ?? pred.detail ?? 'unknown error'}`);
    const outUrl = Array.isArray(pred.output) ? pred.output[0] : pred.output;
    const res = await fetch(outUrl);
    if (!res.ok) throw new Error(`Could not download result (${res.status})`);
    return {
      image: Buffer.from(await res.arrayBuffer()),
      contentType: res.headers.get('content-type') ?? 'image/png',
      model,
    };
  },
};
