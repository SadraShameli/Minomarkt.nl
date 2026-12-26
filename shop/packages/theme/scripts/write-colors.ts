import { fileURLToPath } from 'node:url';

import { colorsAsTheme } from '../src/colors.ts';

await Bun.write(
    fileURLToPath(new URL('../src/colors.css', import.meta.url)),
    colorsAsTheme(),
);
