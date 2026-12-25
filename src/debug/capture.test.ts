import { files } from '../../jest/fakeFileSystem';
import { Capture } from './capture';

jest.mock('expo-file-system', () => require('../../jest/fakeFileSystem'));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  shareAsync: jest.fn().mockResolvedValue(undefined),
}));

beforeEach(() => files.clear());

test('the export holds every row as it was pushed, gyroscope or not', async () => {
  const capture = new Capture();
  const pushed = Array.from({ length: 5000 }, (_, i) => ({
    t: 1_700_000_000_000 + i * 20,
    x: i / 7,
    y: -i / 11,
    z: 1 + i / 13,
    ...(i % 2 === 0 ? { gx: 0, gy: i / 17, gz: -i / 19 } : {}),
    filteredMag: i === 0 ? null : i / 23,
    jerkShortRms: i / 29,
    jerkLongRms: i / 31,
    sustainedRms: i / 37,
    activityEma: i / 41,
    smoothness: i / 50,
    live: i % 3 === 0,
  }));
  pushed.forEach((row) => capture.push(row));

  await capture.exportAndShare();

  expect(capture.count).toBe(5000);
  expect([...files.values()][0]).toBe(JSON.stringify(pushed));
});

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
