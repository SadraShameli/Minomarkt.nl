import { fileURLToPath } from 'node:url';

export const OUTPUT_FOLDER = fileURLToPath(
    new URL('../../../test-results/', import.meta.url),
);

export const REPORT_FOLDER = fileURLToPath(
    new URL('../../../playwright-report/', import.meta.url),
);

export function readSetting(name: string): string {
    const value = process.env[name];
    if (value === undefined || value === '') {
        throw new Error(
            `${name} is missing in .env.local. Start the shop with "bun run local" and run this from shop/.`,
        );
    }
    return value;
}
