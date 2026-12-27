import { isReadByServer } from '@minomarkt/web/scripts/program/site-files';
import { describe, expect, it } from 'vitest';

describe('the files inside the compiled site', () => {
    it.each([
        '.next/BUILD_ID',
        '.next/required-server-files.json',
        '.next/server/app/[locale]/page.js',
        '.next/static/chunks/0a1b.js',
    ])('hold %s, which the server reads', (file) => {
        expect(isReadByServer(file, '.next')).toBe(true);
    });

    it.each([
        '.next/node_modules/pg-3c69/index.js',
        '.next/server/chunks/ssr/0a1b.js',
        '.next/server/app/[locale]/page.js.map',
        '.next/server/app/[locale]/page.js.nft.json',
    ])('leave out %s', (file) => {
        expect(isReadByServer(file, '.next')).toBe(false);
    });
});
