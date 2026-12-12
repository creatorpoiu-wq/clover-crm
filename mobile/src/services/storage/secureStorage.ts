import * as SecureStore from 'expo-secure-store';

/**
 * Chunk-safe SecureStore adapter for iOS Keychain & Android Keystore.
 * Handles Supabase session payloads that can exceed the 2048-byte single-item limit
 * on some Android Keystore implementations.
 */
const CHUNK_SIZE = 1800;

function metaKey(key: string): string {
  return `${key}__chunks`;
}

function chunkKey(key: string, index: number): string {
  return `${key}__c${index}`;
}

export const secureStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    try {
      const countRaw = await SecureStore.getItemAsync(metaKey(key));
      if (countRaw) {
        const count = Number(countRaw);
        if (Number.isFinite(count) && count > 0) {
          const parts: string[] = [];
          for (let i = 0; i < count; i += 1) {
            const part = await SecureStore.getItemAsync(chunkKey(key, i));
            if (part === null) return null;
            parts.push(part);
          }
          return parts.join('');
        }
      }
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    await this.removeItem(key);
    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }
    const total = Math.ceil(value.length / CHUNK_SIZE);
    for (let i = 0; i < total; i += 1) {
      const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      await SecureStore.setItemAsync(chunkKey(key, i), slice);
    }
    await SecureStore.setItemAsync(metaKey(key), String(total));
  },

  async removeItem(key: string): Promise<void> {
    try {
      const countRaw = await SecureStore.getItemAsync(metaKey(key));
      if (countRaw) {
        const count = Number(countRaw);
        if (Number.isFinite(count) && count > 0) {
          for (let i = 0; i < count; i += 1) {
            await SecureStore.deleteItemAsync(chunkKey(key, i));
          }
        }
        await SecureStore.deleteItemAsync(metaKey(key));
      }
      await SecureStore.deleteItemAsync(key);
    } catch {
      // ignore missing keys
    }
  },
};
