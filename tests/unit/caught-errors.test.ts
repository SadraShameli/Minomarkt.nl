import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

const SHOP = fileURLToPath(new URL('../../', import.meta.url));
const SOURCE = /^(?:apps\/(?:medusa|web)|packages\/[^/]+)\/src\/.+\.tsx?$/;
const NOT_OURS = /\/(?:cli|migrations)\//;
const CATCH = /\bcatch\s*(?:\([^)]*\)\s*)?\{/g;
const WRITES =
    /\bconsole\.(?:error|warn)\(|logger\s*\.\s*(?:error|warn)\(|LOGGER\)/;
const REPORTS = /\b(?:captureError|reportError|reportFault)\(|\bthrow\b/;

const ONLY_A_LINE: readonly string[] = [
    'apps/medusa/src/admin/widgets/session-watch.tsx',
    'apps/medusa/src/lib/outside-copy.ts',
    'apps/medusa/src/workflows/search/refresh-search.ts',
    'apps/web/src/features/checkout/draft.ts',
    'packages/observability/src/browser-reports.ts',
];

function blockAt(code: string, start: number): string {
    let depth = 1;
    let end = start;
    while (depth > 0 && end < code.length) {
        const sign = code[end];
        depth += Number(sign === '{') - Number(sign === '}');
        end += 1;
    }
    return code.slice(start, end);
}

function writesOnly(file: string): boolean {
    const code = readFileSync(path.join(SHOP, file), 'utf8');
    return [...code.matchAll(CATCH)]
        .map((found) => blockAt(code, found.index + found[0].length))
        .some((block) => WRITES.test(block) && !REPORTS.test(block));
}

it('no caught error is only a line in the log', () => {
    const files = ['apps', 'packages']
        .flatMap((folder) =>
            readdirSync(path.join(SHOP, folder)).map((name) =>
                path.join(folder, name, 'src'),
            ),
        )
        .flatMap((folder) =>
            readdirSync(path.join(SHOP, folder), { recursive: true }).map(
                (file) => path.join(folder, String(file)),
            ),
        )
        .filter((file) => SOURCE.test(file) && !NOT_OURS.test(file));
    expect(files.length).toBeGreaterThan(100);
    expect(files.filter(writesOnly).toSorted()).toEqual(ONLY_A_LINE);
});
