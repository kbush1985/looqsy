import 'server-only';
import type { TryOnProvider } from './types';
import { mockProvider } from './mock';
import { replicateProvider } from './replicate';

const providers: Record<string, TryOnProvider> = { mock: mockProvider, replicate: replicateProvider };

export function getProvider(): TryOnProvider {
  const name = process.env.TRYON_PROVIDER ?? 'mock';
  const p = providers[name];
  if (!p) throw new Error(`Unknown TRYON_PROVIDER "${name}"`);
  return p;
}
export type { TryOnProvider } from './types';
