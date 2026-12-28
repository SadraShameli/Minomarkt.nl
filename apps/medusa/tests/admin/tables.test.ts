import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { SOURCE_FOLDER } from '@minomarkt/medusa/tests/folders';
import { expect, it } from 'vitest';

const FOLDER = path.join(SOURCE_FOLDER, 'admin');
const START = /<div className="[^"]*\boverflow-x-auto\b[^"]*">\s*<Table>/g;

const files = readdirSync(FOLDER, { encoding: 'utf8', recursive: true })
    .filter((name) => name.endsWith('.tsx'))
    .map((name) => ({
        name,
        text: readFileSync(path.join(FOLDER, name), 'utf8'),
    }))
    .filter(({ text }) => text.includes('<Table>'));

it.each(files)('$name lets its table scroll on a phone', ({ text }) => {
    expect(text.match(START)?.length).toBe(text.split('<Table>').length - 1);
});
