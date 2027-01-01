import { fileURLToPath } from 'node:url';

export const OUTPUT_FOLDER = fileURLToPath(
    new URL('../../../test-results/', import.meta.url),
);

export const MEDUSA_BUILD = fileURLToPath(
    new URL('../../../apps/medusa/.medusa/server/', import.meta.url),
);

export function readSetting(name: string): string {
    const value = process.env[name];
    if (value === undefined || value === '') {
        throw new Error(
            `${name} is missing. Copy .env.example to .env and run this from the top folder.`,
        );
    }
    return value;
}

const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);

export function localAddress(setting: string): URL {
    const address = new URL(readSetting(setting));
    if (!LOCAL.has(address.hostname)) {
        throw new Error(`${setting} must refer to the local test shop`);
    }
    return address;
}

export function secureSite(): string {
    return readSetting('SITE_ADDRESS').replace(/^http:/, 'https:');
}
