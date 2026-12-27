import { describe, expect, it } from 'vitest';

import { readEnvironment } from '../src/environment.ts';

const siteKey = 'invented-key-of-32-letters-or-more';

const complete = {
    CHROMIUM_PATH: '/usr/bin/chromium',
    RENDER_HOST: '0.0.0.0',
    RENDER_PORT: '4000',
    SITE_KEY: siteKey,
    SITE_URL: 'http://site.example.test:3000',
};

describe('readEnvironment', () => {
    it('reads every setting', () => {
        expect(readEnvironment(complete)).toEqual({
            chromiumPath: '/usr/bin/chromium',
            host: '0.0.0.0',
            port: 4000,
            siteKey,
            siteUrl: new URL('http://site.example.test:3000'),
        });
    });

    it('answers only this computer unless a place says otherwise', () => {
        expect(
            readEnvironment({ ...complete, RENDER_HOST: undefined }).host,
        ).toBe('127.0.0.1');
    });

    it.each([undefined, ''])(
        'goes on when the optional ones are %j',
        (none) => {
            const environment = readEnvironment({
                ...complete,
                CHROMIUM_PATH: none,
            });
            expect(environment.chromiumPath).toBeNull();
        },
    );

    it.each(['RENDER_PORT', 'SITE_KEY', 'SITE_URL'])(
        'stops with the name of a missing %s',
        (name) => {
            expect(() =>
                readEnvironment({ ...complete, [name]: undefined }),
            ).toThrow(name);
        },
    );

    it('refuses a short key', () => {
        expect(() =>
            readEnvironment({ ...complete, SITE_KEY: 'short' }),
        ).toThrow('SITE_KEY');
    });

    it('names a wrong setting and never its value', () => {
        const read = () =>
            readEnvironment({ ...complete, SITE_URL: 'ftp://secret-value' });
        expect(read).toThrow('SITE_URL');
        expect(read).not.toThrow('secret-value');
    });
});
