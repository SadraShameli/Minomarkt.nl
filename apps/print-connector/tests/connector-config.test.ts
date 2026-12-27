import { describe, expect, it } from 'vitest';

import { readConfig } from '../src/connector-config.ts';

const STATION = '6f0f7c52-6b2e-4c39-9d0a-5a1f0c0de002';
const SITE = 'https://winkel.example.test';
const PRINTER = 'tcp://printer.example.test:9100';

function argumentsOf(changes: Readonly<Record<string, string>> = {}): string[] {
    const flags = {
        printer: PRINTER,
        site: SITE,
        station: STATION,
        ...changes,
    };
    return Object.entries(flags)
        .filter(([, value]) => value !== '')
        .map(([name, value]) => `--${name}=${value}`);
}

describe('the words after the command', () => {
    it('give the shop, the station and the printer', () => {
        const config = readConfig([...argumentsOf(), '--cut', '--once']);
        expect(config).toMatchObject({
            browser: null,
            cut: true,
            once: true,
            pair: false,
            stationId: STATION,
        });
        expect(config.site.href).toBe(`${SITE}/`);
        expect(config.printer?.port).toBe('9100');
        expect(config.journalPath).toContain(`${STATION}.sqlite`);
    });

    it('may leave the printer out while pairing', () => {
        const words = [...argumentsOf({ printer: '' }), '--pair'];
        expect(readConfig(words)).toMatchObject({ pair: true, printer: null });
    });

    it.each([
        ['a shop without https', { site: 'http://winkel.example.test' }],
        ['a password in the address', { site: 'https://a:b@example.test' }],
        ['no station', { station: '' }],
        ['a station that is no code', { station: 'keuken' }],
        ['no printer', { printer: '' }],
        ['a printer behind http', { printer: 'http://printer.example.test' }],
    ])('refuse %s', (_, changes) => {
        expect(() => readConfig(argumentsOf(changes))).toThrow(
            expect.objectContaining({ name: 'ConnectorError' }),
        );
    });
});
