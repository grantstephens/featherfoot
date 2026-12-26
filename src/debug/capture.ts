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

export class Capture {
  private rows: CaptureRow[] = [];

  push(row: CaptureRow): void {
    this.rows.push(row);
  }

  get count(): number {
    return this.rows.length;
  }

  clear(): void {
    this.rows = [];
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
    file.write(JSON.stringify(this.rows));
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri);
    }
  }
}
