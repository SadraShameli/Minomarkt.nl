import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const KEPT_FOLDER = path.resolve(import.meta.dirname, '../../.local');

export function keptFolder(name: string): string {
    const folder = path.join(KEPT_FOLDER, name);
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    writeFileSync(path.join(KEPT_FOLDER, '.gitignore'), '*\n');
    return folder;
}
