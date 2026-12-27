/**
 * An in-memory stand-in for the parts of expo-file-system that
 * debug/capture.ts uses. Use with
 * `jest.mock('expo-file-system', () => require('.../jest/fakeFileSystem'))`.
 */
export const files = new Map<string, string>();

export class Directory {
  constructor(readonly uri: string) {}

  list(): File[] {
    const prefix = `${this.uri}/`;
    return [...files.keys()]
      .filter((uri) => uri.startsWith(prefix))
      .map((uri) => new File(this, uri.slice(prefix.length)));
  }
}

export class File {
  readonly uri: string;

  constructor(
    directory: Directory,
    readonly name: string,
  ) {
    this.uri = `${directory.uri}/${name}`;
  }

  create(): void {
    files.set(this.uri, '');
  }

  writeSync(content: string): void {
    files.set(this.uri, content);
  }

  delete(): void {
    files.delete(this.uri);
  }
}

export const Paths = { cache: new Directory('cache'), document: new Directory('document') };
