import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const KEPT_FOLDER = resolve(import.meta.dirname, '../../.local');

export function keptFolder(name: string): string {
    const folder = join(KEPT_FOLDER, name);
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    writeFileSync(join(KEPT_FOLDER, '.gitignore'), '*\n');
    return folder;
}
