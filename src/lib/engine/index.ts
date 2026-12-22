import 'server-only';
import type { AsyncTryOnProvider, TryOnProvider } from './types';
import { mockProvider } from './mock';
import { replicateProvider } from './replicate';
import { runpodProvider } from './runpod';

const providers: Record<string, TryOnProvider | AsyncTryOnProvider> = { mock: mockProvider, replicate: replicateProvider, runpod: runpodProvider };

export function getProvider(): TryOnProvider | AsyncTryOnProvider {
  const name = process.env.TRYON_PROVIDER ?? 'mock';
  const p = providers[name];
  if (!p) throw new Error(`Unknown TRYON_PROVIDER "${name}"`);
  return p;
}
export const isAsync = (p: TryOnProvider | AsyncTryOnProvider): p is AsyncTryOnProvider => 'async' in p && p.async === true;
export type { TryOnProvider, AsyncTryOnProvider } from './types';
