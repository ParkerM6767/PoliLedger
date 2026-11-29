import { File, Paths } from 'expo-file-system';

// (claude) Large raw downloads (Voteview vote files) live in the OS cache directory, not SQLite.
// The OS may evict them; callers check has() and refetch.
const fileFor = (key: string) => new File(Paths.cache, `poliledger-${key.replace(/[^a-z0-9-]/gi, '_')}.csv`);

export const textCache = {
  has: (key: string) => fileFor(key).exists,
  read: (key: string) => fileFor(key).text(),
  async write(key: string, text: string) {
    const file = fileFor(key);
    if (!file.exists) file.create();
    file.write(text);
  },
};
