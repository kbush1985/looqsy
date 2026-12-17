import type { TryOnProvider } from './types';

// Development provider: returns the selfie unchanged so the whole loop can be exercised without model spend.
export const mockProvider: TryOnProvider = {
  name: 'mock',
  async run({ selfie }) {
    await new Promise((r) => setTimeout(r, 1500));
    return { image: selfie.bytes, contentType: selfie.contentType, model: 'mock-identity' };
  },
};
