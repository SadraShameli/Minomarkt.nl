import http from 'node:http';
import type { AddressInfo } from 'node:net';

import { ShopMode } from '@minomarkt/shared/mode';
import { test as base, expect } from '@playwright/test';

import {
    type CheckSettings,
    Expected,
    Part,
    visit,
} from '../../../apps/render/watch/check-shop.ts';
import { openDoor } from '../../../infra/local/gateway.ts';
import { readSetting } from '../fixtures/settings.ts';

const CHECKOUT = '/afrekenen/';
const CART_COOKIE = '__Host-mino_cart';
const COUNT_COOKIE = 'mino_cart_count';
const VISIT_MS = 100_000;

interface WatchedShop {
    readonly address: string;
    readonly asked: string[];
    readonly broken: Set<string>;
}

async function listen(server: http.Server): Promise<number> {
    await new Promise<void>((resolve) => {
        server.listen(0, 'localhost', resolve);
    });
    return (server.address() as AddressInfo).port;
}

const test = base.extend<{ shop: WatchedShop }>({
    shop: async ({}, use) => {
        const asked: string[] = [];
        const broken = new Set<string>();
        const between = http.createServer((request, response) => {
            const path = request.url ?? '/';
            asked.push(`${request.method} ${path}`);
            if (broken.has(path)) {
                response.writeHead(500).end();
                return;
            }
            const onward = http.request(
                {
                    headers: request.headers,
                    host: 'localhost',
                    method: request.method,
                    path,
                    port: readSetting('SITE_PORT'),
                },
                (answer) => {
                    response.writeHead(
                        answer.statusCode ?? 502,
                        answer.rawHeaders,
                    );
                    answer.pipe(response);
                },
            );
            onward.on('error', () => response.destroy());
            request.pipe(onward);
        });
        const door = await openDoor(0, await listen(between));
        await use({ address: door.address, asked, broken });
        door.stop();
        between.close();
        between.closeAllConnections();
    },
});

function settingsFor(address: string): CheckSettings {
    return {
        SHOP_CHECK_ADDRESS: address,
        SHOP_CHECK_EXPECTS: Expected.Open,
        SHOP_CHECK_MODE: ShopMode.Local,
    };
}

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== 'computer chromium',
        'The check brings its own browser.',
    );
    test.setTimeout(3 * VISIT_MS);
});

test('5 a checkout that does not open is found', async ({ shop }) => {
    shop.broken.add(CHECKOUT);
    const { failed } = await visit(settingsFor(shop.address), []);
    expect(failed).toBe(Part.Checkout);
});

test('5 a server that is gone is found', async () => {
    const { failed } = await visit(settingsFor('https://localhost:1'), []);
    expect(failed).toBe(Part.Home);
});

test('7 the check leaves no order, statistic or new cart', async ({
    shop,
}) => {
    const settings = settingsFor(shop.address);
    const first = await visit(settings, []);
    expect(first).toMatchObject({ failed: null });
    const second = await visit(settings, first.cookies);
    expect(second).toMatchObject({ failed: null });

    const valueOf = (name: string, { cookies }: typeof first) =>
        cookies.find((cookie) => cookie.name === name)?.value;
    const cartOf = (done: typeof first) =>
        valueOf(CART_COOKIE, done)?.split('.')[0];
    expect(cartOf(first)).toBeTruthy();
    expect(cartOf(second)).toBe(cartOf(first));
    expect(valueOf(COUNT_COOKIE, second)).toMatch(/^0\./);
    expect(
        second.cookies.filter(({ name }) => /^(?:_ga|_gcl|_cl)/.test(name)),
    ).toEqual([]);
    expect(shop.asked).toContain(`GET ${CHECKOUT}`);
    expect(
        shop.asked.filter((line) => line.startsWith(`POST ${CHECKOUT}`)),
    ).toEqual([]);
});

test('7 a check that stopped halfway is tidied by the next one', async ({
    shop,
}) => {
    const settings = settingsFor(shop.address);
    shop.broken.add(CHECKOUT);
    const stopped = await visit(settings, []);
    expect(stopped.failed).toBe(Part.Checkout);
    shop.broken.clear();
    const next = await visit(settings, stopped.cookies);
    expect(next.failed).toBeNull();
    expect(
        next.cookies.find(({ name }) => name === COUNT_COOKIE)?.value,
    ).toMatch(/^0\./);
});
