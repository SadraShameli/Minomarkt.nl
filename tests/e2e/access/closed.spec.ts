import { createHmac } from 'node:crypto';

import { findRule } from '@minomarkt/medusa/src/api/rules/index';
import { medusaAdmin } from '@minomarkt/medusa/src/api/rules/medusa-admin';
import { medusaAuth } from '@minomarkt/medusa/src/api/rules/medusa-auth';
import { medusaStore } from '@minomarkt/medusa/src/api/rules/medusa-store';
import type { APIRequestContext } from '@playwright/test';

import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import { dashboard } from './own-staff.ts';

const ONE_PROJECT = 'computer chromium';
const HOUR = 3600;
const AT_ONCE = 10;

const CLOSED = [medusaAdmin, medusaAuth, medusaStore].flatMap(
    ({ closed = [] }) =>
        closed.flatMap(({ address, methods }) => {
            const path = address.replaceAll(/:\w+/g, 'verzonnen');
            return methods
                .filter((method) => findRule(method, path) === null)
                .map((method) => ({ method, path }));
        }),
);

const FILES = [
    ['POST', '/admin/orders/export'],
    ['POST', '/admin/products/export'],
    ['POST', '/admin/products/import'],
    ['POST', '/admin/products/imports'],
    ['POST', '/admin/customers/export'],
    ['POST', '/admin/inventory-items/export'],
] as const;

const NOT_ON_STAFF_ADDRESS = [
    '/hooks/payment/verzonnen',
    '/internal/photos',
    '/static/verzonnen.csv',
    '/store/products',
    '/store/shop/menu',
] as const;

function encode(part: object): string {
    return Buffer.from(JSON.stringify(part)).toString('base64url');
}

function customerToken(): string {
    const now = Math.floor(Date.now() / 1000);
    const content = [
        encode({ alg: 'HS256', typ: 'JWT' }),
        encode({
            actor_id: 'cus_verzonnen',
            actor_type: 'customer',
            app_metadata: {},
            auth_identity_id: 'authid_verzonnen',
            exp: now + HOUR,
            iat: now,
            user_metadata: {},
        }),
    ].join('.');
    const signature = createHmac('sha256', readSetting('JWT_SECRET'))
        .update(content)
        .digest('base64url');
    return `${content}.${signature}`;
}

async function askAll(
    request: APIRequestContext,
    headers: Record<string, string> = {},
): Promise<string[]> {
    const open: string[] = [];
    for (let start = 0; start < CLOSED.length; start += AT_ONCE) {
        await Promise.all(
            CLOSED.slice(start, start + AT_ONCE).map(
                async ({ method, path }) => {
                    const answer = await request.fetch(dashboard(path), {
                        headers,
                        maxRedirects: 0,
                        method,
                    });
                    if (![401, 403, 404].includes(answer.status())) {
                        open.push(`${method} ${path}: ${answer.status()}`);
                    }
                },
            ),
        );
    }
    return open;
}

test.describe('what is closed', () => {
    test.describe.configure({ timeout: 180_000 });

    test.beforeEach(({}, { project }) => {
        test.skip(project.name !== ONE_PROJECT, 'Asks no screen');
    });

    test('is closed for nobody and for a customer', async ({ request }) => {
        expect(CLOSED.length).toBeGreaterThan(200);
        expect(await askAll(request)).toEqual([]);
        expect(
            await askAll(request, {
                authorization: `Bearer ${customerToken()}`,
            }),
        ).toEqual([]);
    });

    test('is closed for staff and for the owner', async ({
        ownerPage,
        staffPage,
    }) => {
        expect(await askAll(staffPage.request)).toEqual([]);
        expect(await askAll(ownerPage.request)).toEqual([]);
    });

    test("holds Medusa's own exports and imports", async ({ ownerPage }) => {
        for (const [method, path] of FILES) {
            const answer = await ownerPage.request.fetch(path, {
                data: {},
                method,
            });
            expect(answer.status(), path).toBe(403);
        }
    });

    test('is not there on the staff address, whatever key is sent', async ({
        ownerPage,
    }) => {
        const sent: readonly Record<string, string>[] = [
            {},
            { 'x-site-key': 'verzonnen-sleutel' },
        ];
        for (const headers of sent) {
            for (const path of NOT_ON_STAFF_ADDRESS) {
                const answer = await ownerPage.request.get(path, { headers });
                expect(answer.status(), path).toBe(404);
            }
        }
        const health = await ownerPage.request.get('/health');
        expect([200, 404]).toContain(health.status());
        if (health.ok()) {
            expect(await health.text()).toBe('OK');
        }
    });

    test('stays closed for another way of writing', async ({ staffPage }) => {
        for (const path of [
            '/admin//uploads/one',
            '/ADMIN/Uploads/one',
            '/admin/%75ploads/one',
            '/admin/api-keys/',
            '//admin/api-keys',
        ]) {
            const answer = await staffPage.request.fetch(
                `${readSetting('DASHBOARD_ADDRESS')}${path}`,
            );
            expect([403, 404], path).toContain(answer.status());
        }
    });

    test('gives a printer with a wrong key what an unknown one gets', async ({
        request,
    }) => {
        const ask = async (station: string, key: string) => {
            const answer = await request.post(
                '/wp-json/mino/v1/print/connector/heartbeat',
                {
                    data: {},
                    headers: {
                        'X-Mino-Print-Key': key,
                        'X-Mino-Print-Station': station,
                        'x-site-key': 'verzonnen-sleutel',
                    },
                },
            );
            return [answer.status(), await answer.text()];
        };
        const unknown = await ask('verzonnen', 'verkeerd');
        expect(unknown[0]).toBe(401);
        expect(await ask('', '')).toEqual(unknown);
    });
});
