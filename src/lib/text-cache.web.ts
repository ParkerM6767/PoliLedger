// (claude) expo-file-system has no web support, so web keeps downloads for the session only.
const memory = new Map<string, string>();

export const textCache = {
  has: (key: string) => memory.has(key),
  read: async (key: string) => memory.get(key) ?? '',
  async write(key: string, text: string) {
    memory.set(key, text);
  },
};
