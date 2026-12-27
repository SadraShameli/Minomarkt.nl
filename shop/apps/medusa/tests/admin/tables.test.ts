import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

const FOLDER = join(import.meta.dirname, '../../src/admin');
const START = /<div className="[^"]*\boverflow-x-auto\b[^"]*">\s*<Table>/g;

const files = readdirSync(FOLDER, { encoding: 'utf8', recursive: true })
    .filter((name) => name.endsWith('.tsx'))
    .map((name) => ({
        name,
        text: readFileSync(join(FOLDER, name), 'utf8'),
    }))
    .filter(({ text }) => text.includes('<Table>'));

it.each(files)('$name lets its table scroll on a phone', ({ text }) => {
    expect(text.match(START)?.length).toBe(text.split('<Table>').length - 1);
});
