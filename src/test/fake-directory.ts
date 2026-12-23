const missing = () => new DOMException('Not found', 'NotFoundError');

/** Enough of FileSystemDirectoryHandle to sync with. */
export class FakeDirectory {
  readonly kind = 'directory';
  readonly name: string;
  files = new Map<string, Blob>();
  directories = new Map<string, FakeDirectory>();
  permission: PermissionState = 'granted';
  gone = false;
  failWrites = false;

  constructor(name: string) { this.name = name; }

  async queryPermission() { return this.permission; }
  async requestPermission() { this.permission = 'granted'; return this.permission; }

  async *entries(): AsyncGenerator<[string, { kind: string }]> {
    if (this.gone) throw missing();
    for (const name of this.directories.keys()) yield [name, { kind: 'directory' }];
    for (const name of this.files.keys()) yield [name, { kind: 'file' }];
  }
  async getDirectoryHandle(name: string, { create = false } = {}) {
    if (this.gone) throw missing();
    if (!this.directories.has(name)) {
      if (!create) throw missing();
      this.directories.set(name, new FakeDirectory(name));
    }
    return this.directories.get(name)!;
  }
  async getFileHandle(name: string, { create = false } = {}) {
    if (this.gone || (!create && !this.files.has(name))) throw missing();
    return {
      getFile: async () => this.files.get(name)!,
      createWritable: async () => {
        let data: Blob;
        return {
          write: async (blob: Blob) => {
            if (this.failWrites) throw new DOMException('Disk full', 'QuotaExceededError');
            data = blob;
          },
          close: async () => { this.files.set(name, data); },
          abort: async () => {},
        };
      },
    };
  }
  async removeEntry(name: string) { this.files.delete(name); }
}
