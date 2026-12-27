import { describe, expect, it } from 'vitest';

import { ImageProgram, ReleaseImage } from '@minomarkt/infra/local/image';
import { describePrograms } from '@minomarkt/infra/local/programs';
import type { LocalSettings } from '@minomarkt/infra/local/settings';

const COMMIT = 'a'.repeat(40);
const settings = {
    DASHBOARD_ADDRESS: 'https://localhost:20001',
    MEDUSA_PORT: '20002',
    MEDUSA_PUBLISHABLE_KEY: 'pk_invented',
    MEDUSA_URL: 'http://127.0.0.1:20002',
    MOLLIE_PORT: '20003',
    RENDER_URL: 'http://127.0.0.1:20004',
    SITE_PORT: '20005',
    SITE_URL: 'http://127.0.0.1:20005',
    TELEGRAM_PORT: '20007',
    WORKER_PORT: '20006',
} as unknown as LocalSettings & { readonly MEDUSA_PUBLISHABLE_KEY: string };

const image = new ReleaseImage('shop-test-image', settings, COMMIT);
const inImage: ReadonlySet<string> = new Set(Object.values(ImageProgram));

describe('a shop from the release image', () => {
    it('starts its four programs from the image of the commit', () => {
        const works = describePrograms(settings, image)
            .map(({ work }) => work)
            .filter(({ name }) => inImage.has(name));

        expect(works).toHaveLength(inImage.size);
        for (const { command, name, settings: given } of works) {
            expect(command.slice(0, 2)).toEqual(['docker', 'compose']);
            expect(command).toContain('shop-test-image');
            expect(command.at(-1)).toBe(name);
            expect(given.SHOP_COMMIT).toBe(COMMIT);
            expect(given.MEDUSA_PUBLISHABLE_KEY).toBe('pk_invented');
        }
    });

    it('keeps the pretend Mollie, the pretend Telegram and the gateway here', () => {
        const others = describePrograms(settings, image).filter(
            ({ work }) => !inImage.has(work.name),
        );

        expect(others.map(({ work }) => work.command)).toEqual([
            ['bun', 'infra/local/mollie/server.ts'],
            ['bun', 'tests/telegram/pretend/server.ts'],
            ['bun', 'infra/local/gateway.ts'],
        ]);
    });

    it('gets a bridge to them where Docker has its own network', () => {
        const [bridge] = describePrograms(settings, image, '172.17.0.1');

        expect(bridge?.address).toBe('http://172.17.0.1:20003');
        expect(bridge?.work.command).toEqual(['bun', 'infra/local/bridge.ts']);
    });

    it('looks at the same addresses as a shop from source', () => {
        const addresses = (from?: ReleaseImage) =>
            describePrograms(settings, from).map(({ address }) => address);

        expect(addresses(image)).toEqual(addresses());
    });
});
