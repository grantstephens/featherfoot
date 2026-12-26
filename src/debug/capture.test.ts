import { files } from '../../jest/fakeFileSystem';
import { Capture } from './capture';

jest.mock('expo-file-system', () => require('../../jest/fakeFileSystem'));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  shareAsync: jest.fn().mockResolvedValue(undefined),
}));

beforeEach(() => files.clear());

test('exporting keeps one file, in the cache, and clears out older exports', async () => {
  files.set('document/featherfoot-debug-1.json', 'left behind by an earlier version');
  files.set('cache/featherfoot-debug-2.json', 'last export');
  files.set('document/SQLite', 'not an export');

  await new Capture().exportAndShare();

  const uris = [...files.keys()].sort();
  expect(uris).toHaveLength(2);
  expect(uris[0]).toMatch(/^cache\/featherfoot-debug-\d+\.json$/);
  expect(uris[0]).not.toBe('cache/featherfoot-debug-2.json');
  expect(uris[1]).toBe('document/SQLite');
});
