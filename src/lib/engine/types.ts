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
