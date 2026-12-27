import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
    findUnhealthy,
    ImageProgram,
    ReleaseImage,
} from '@minomarkt/infra/local/image';
import { describePrograms } from '@minomarkt/infra/local/programs';
import type { LocalSettings } from '@minomarkt/infra/local/settings';
import { SHOP_FOLDER } from '@minomarkt/tests/integration/places';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { findService } from '../release/read-compose.ts';

const COMMIT = 'a'.repeat(40);
const settings = {
    DASHBOARD_ADDRESS: 'https://localhost:20001',
    MEDUSA_PORT: '20002',
    MEDUSA_PUBLISHABLE_KEY: 'pk_invented',
    MEDUSA_URL: 'http://127.0.0.1:20002',
    MOLLIE_PORT: '20003',
    OUTSIDE_PORT: '20008',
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

    it('keeps the pretend services and the gateway here', () => {
        const others = describePrograms(settings, image).filter(
            ({ work }) => !inImage.has(work.name),
        );

        expect(others.map(({ work }) => work.command)).toEqual([
            ['bun', 'infra/local/mollie/server.ts'],
            ['bun', 'infra/local/outside/server.ts'],
            ['bun', 'tests/telegram/pretend/server.ts'],
            ['bun', 'infra/local/gateway.ts'],
        ]);
    });

    it('gets a bridge to them where Docker has its own network', () => {
        const [bridge] = describePrograms(settings, image, '192.0.2.1');

        expect(bridge?.address).toBe('http://192.0.2.1:20003');
        expect(bridge?.work.command).toEqual(['bun', 'infra/local/bridge.ts']);
    });

    it('looks at the same addresses as a shop from source', () => {
        const addresses = (from?: ReleaseImage) =>
            describePrograms(settings, from).map(({ address }) => address);

        expect(addresses(image)).toEqual(addresses());
    });
});

const { services } = z
    .object({
        services: z.record(
            z.string(),
            z.object({
                command: z.array(z.string()).default([]),
                environment: z.record(z.string(), z.unknown()),
                init: z.boolean().optional(),
            }),
        ),
    })
    .parse(
        Bun.YAML.parse(
            readFileSync(join(SHOP_FOLDER, 'infra/local/image.yaml'), 'utf8'),
        ),
    );
const ONLY_HERE = new Set([
    'BREVO_API_ROOT',
    'GOOGLE_API_ROOT',
    'MOLLIE_API_ENDPOINT',
    'TELEGRAM_API_ROOT',
]);
const ONLY_ON_THE_SERVER = new Set([
    'SENTRY_DSN',
    'SENTRY_ORGANIZATION',
    'SENTRY_READ_KEY',
    'TEST_RECEIVERS',
]);

describe('the programs here and on the server', () => {
    it.each([
        ['medusa', 'medusa'],
        ['render', 'render'],
        ['site', 'web'],
        ['step', 'migrate'],
        ['worker', 'worker'],
    ])('%s gets the settings of %s, and no other', (here, there) => {
        const own = Object.keys(services[here]?.environment ?? {});
        const wanted = Object.keys(findService(there).environment);

        expect(own.filter((name) => !ONLY_HERE.has(name)).toSorted()).toEqual(
            wanted.filter((name) => !ONLY_ON_THE_SERVER.has(name)).toSorted(),
        );
        expect(services[here]?.init).toBe(findService(there).init);
    });

    it.each([
        ['medusa', 'medusa'],
        ['site', 'web'],
        ['worker', 'worker'],
    ])('%s starts as %s does', (here, there) => {
        expect(services[here]?.command).toEqual(findService(there).command);
    });
});

describe('the health check of Docker', () => {
    it('is awaited for every program', () => {
        expect(
            findUnhealthy(
                'medusa healthy\nrender healthy\nsite starting\nworker unhealthy\n',
            ),
        ).toEqual(['worker', 'site']);
    });
});
