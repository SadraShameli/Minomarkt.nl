import path from 'node:path';

export const SITE = {
    host: 'minomarktnl.test',
    origin: 'https://minomarktnl.test',
} as const;

export const ROOT = path.resolve(import.meta.dirname, '../../..');

export const OUTPUT = path.join(ROOT, 'tests/e2e/.output');

export const FILES = {
    catalogue: path.join(OUTPUT, 'catalogue.json'),
    records: path.join(OUTPUT, 'records'),
    server: path.join(OUTPUT, 'records/server.jsonl'),
    notes: path.join(OUTPUT, 'records/notes.jsonl'),
} as const;

export const PROXY_VARIABLE = 'E2E_PROXY';

export const VISITOR_COOKIE = 'mino_e2e_visitor';

export function needed(variable: string): string {
    const value = process.env[variable];
    if (!value) {
        throw new Error(
            `${variable} is missing. Start the tests with "bun run test:e2e".`,
        );
    }

    return value;
}
