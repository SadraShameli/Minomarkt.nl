import { writeFile } from 'node:fs/promises';

import { compileStylesheet } from '@minomarkt/print/styles/compile';

const FOLDER = new URL('../src/workflows/reports/', import.meta.url);

const css = await compileStylesheet(new URL('file-layout.css', FOLDER));

await writeFile(
    new URL('file-style.ts', FOLDER),
    `export const FILE_STYLE = ${JSON.stringify(css)};\n`,
);
