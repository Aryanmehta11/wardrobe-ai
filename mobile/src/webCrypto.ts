// The Supabase library protects sign-in with the browser's `crypto`, which phones lack: without it, it
// quietly falls back to a weaker method. Must be imported before the Supabase client is created.
import * as Crypto from 'expo-crypto';

if (typeof globalThis.crypto === 'undefined') {
  Object.defineProperty(globalThis, 'crypto', {
    value: {
      getRandomValues: Crypto.getRandomValues,
      randomUUID: Crypto.randomUUID,
      subtle: { digest: (_sha256: string, data: BufferSource) => Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data) },
    },
  });
}
