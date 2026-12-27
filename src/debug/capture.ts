/**
 * Capture buffers one drive's raw accelerometer samples plus
 * SmoothnessEngine's internal state (see scoring.ts's `debugSnapshot`), for
 * export via Settings' "Export last drive" action. This exists for
 * debugging and algorithm-tuning — e.g. it's what surfaced the motorway
 * vibration-vs-harsh-driving miscalibration in the first place — not as a
 * trip-history export/import feature (see AGENTS.md's "no CSV
 * export/import" simplification, a different, deliberately out-of-scope
 * thing: reconciling stored trip summaries across devices).
 *
 * Scoped to the current app session's most recent drive, in memory only —
 * not persisted, so this never grows the on-device storage footprint.
 */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export interface CaptureRow {
  t: number;
  x: number;
  y: number;
  z: number;
  /** Most recent gyroscope reading (rad/s), when the phone has one. */
  gx?: number;
  gy?: number;
  gz?: number;
  filteredMag: number | null;
  jerkShortRms: number;
  jerkLongRms: number;
  sustainedRms: number;
  activityEma: number;
  smoothness: number;
  live: boolean;
}

const EXPORT_NAME = /^featherfoot-debug-\d+\.json$/;

function readRow(chunk: Float64Array, offset: number): CaptureRow {
  const at = (field: number) => chunk[offset + field]!;
  // JSON.stringify leaves out an undefined gyro reading, as it did when the
  // sample never had one.
  const optional = (field: number) => (Number.isNaN(at(field)) ? undefined : at(field));
  return {
    t: at(0),
    x: at(1),
    y: at(2),
    z: at(3),
    gx: optional(4),
    gy: optional(5),
    gz: optional(6),
    filteredMag: optional(7) ?? null,
    jerkShortRms: at(8),
    jerkLongRms: at(9),
    sustainedRms: at(10),
    activityEma: at(11),
    smoothness: at(12),
    live: at(13) === 1,
  };
}

/**
 * deleteExports removes every export written so far, including those earlier
 * versions left in the documents directory, where they were never cleaned up.
 */
export function deleteExports(): void {
  for (const directory of [Paths.cache, Paths.document]) {
    for (const entry of directory.list()) {
      if (entry instanceof File && EXPORT_NAME.test(entry.name)) entry.delete();
    }
  }
}

/** Numbers stored per row, in the order `push` writes them. */
const WIDTH = 14;
/** About 80 seconds of samples. */
const CHUNK_ROWS = 4096;

export class Capture {
  // An hour's drive is ~180,000 rows. Held as objects they cost several times
  // what the numbers do, so they are packed into typed arrays: NaN stands for a
  // missing value and `live` is 0 or 1.
  private chunks: Float64Array[] = [];
  private length = 0;

  push(row: CaptureRow): void {
    const offset = (this.length % CHUNK_ROWS) * WIDTH;
    if (offset === 0) this.chunks.push(new Float64Array(CHUNK_ROWS * WIDTH));
    const chunk = this.chunks[this.chunks.length - 1]!;
    chunk[offset] = row.t;
    chunk[offset + 1] = row.x;
    chunk[offset + 2] = row.y;
    chunk[offset + 3] = row.z;
    chunk[offset + 4] = row.gx ?? NaN;
    chunk[offset + 5] = row.gy ?? NaN;
    chunk[offset + 6] = row.gz ?? NaN;
    chunk[offset + 7] = row.filteredMag ?? NaN;
    chunk[offset + 8] = row.jerkShortRms;
    chunk[offset + 9] = row.jerkLongRms;
    chunk[offset + 10] = row.sustainedRms;
    chunk[offset + 11] = row.activityEma;
    chunk[offset + 12] = row.smoothness;
    chunk[offset + 13] = row.live ? 1 : 0;
    this.length++;
  }

  get count(): number {
    return this.length;
  }

  clear(): void {
    this.chunks = [];
    this.length = 0;
  }

  /** The rows as a JSON array, built a chunk at a time to keep the peak down. */
  private toJson(): string {
    const parts = this.chunks.map((chunk, index) => {
      const rows: CaptureRow[] = [];
      const count = Math.min(CHUNK_ROWS, this.length - index * CHUNK_ROWS);
      for (let i = 0; i < count; i++) rows.push(readRow(chunk, i * WIDTH));
      return JSON.stringify(rows).slice(1, -1);
    });
    return `[${parts.join(',')}]`;
  }

  /**
   * exportAndShare writes the buffered rows to a JSON file and opens the OS
   * share sheet. The file lives in the cache directory (not backed up, and
   * Android may reclaim it) and replaces any earlier export.
   */
  async exportAndShare(): Promise<void> {
    deleteExports();
    const file = new File(Paths.cache, `featherfoot-debug-${Date.now()}.json`);
    file.create();
    file.writeSync(this.toJson());
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri);
    }
  }
}
