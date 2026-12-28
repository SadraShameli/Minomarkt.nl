import { once } from 'node:events';
import { createServer } from 'node:http';
import path from 'node:path';

import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { WorkerMode } from '@minomarkt/medusa/src/environment';
import { captureError } from '@minomarkt/observability/logger';
import { startReports } from '@minomarkt/observability/sentry';
import { ShopEvent } from '@minomarkt/shared/events';
import { ShopMode } from '@minomarkt/shared/mode';
import { Role } from '@minomarkt/shared/values/people';
import {
    dsnAt,
    ReportReceiver,
    type SentItem,
} from '@minomarkt/tests/fakes/reports/receiver';
import { flush, getCurrentScope } from '@sentry/bun';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
    onTestFinished,
    vi,
} from 'vitest';
import { z } from 'zod';

import { accountsOf, newAddress } from '../account/accounts.ts';
import { signIn } from '../catalogue/catalogue.ts';
import { findFreePort, LOCALHOST, MEDUSA_FOLDER } from '../places.ts';
import { Program } from '../program.ts';
import type { Settings } from '../run-command.ts';
import { type StartedShop, startShop } from '../start.ts';

const PRELOAD = `--preload ${path.join(MEDUSA_FOLDER, 'instrument.mts')}`;
const POINTS = '/store/shop/me/points';
const SAVED = '/store/shop/me/dishes';
const REVIEWS = '/admin/shop/reviews';
const TABLES = ['points_entry', 'saved_dish', 'review'] as const;
const FORGED = '198.51.100.9';
const LONGEST_STOP_MS = 15_000;
const SECRETS = {
    arabic: 'سمير المثال',
    name: 'Noor van Voorbeeld',
    persian: 'نور نمونه',
} as const;

const Tagged = z.object({ tags: z.record(z.string(), z.unknown()) });

let receiver: ReportReceiver;
let shop: StartedShop;

function databaseOf({ scope }: StartedShop) {
    return scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
}

function reporting(dsn: string): Settings {
    return {
        BUN_OPTIONS: PRELOAD,
        SENTRY_DSN: dsn,
        SENTRY_RELEASE: 'invented',
    };
}

async function withoutTables(work: () => Promise<void>): Promise<void> {
    const database = databaseOf(shop);
    for (const table of TABLES) {
        await database.raw('alter table ?? rename to ??', [
            table,
            `gone_${table}`,
        ]);
    }
    try {
        await work();
    } finally {
        for (const table of TABLES) {
            await database.raw('alter table ?? rename to ??', [
                `gone_${table}`,
                table,
            ]);
        }
    }
}

async function reportWith(tag: string): Promise<SentItem | undefined> {
    return vi.waitFor(
        () => {
            const found = receiver.errors.find(
                (error) => Tagged.safeParse(error).data?.tags.tag === tag,
            );
            expect(found).toBeDefined();
            return found;
        },
        { interval: 100, timeout: 20_000 },
    );
}

beforeAll(async () => {
    receiver = await ReportReceiver.started();
    shop = await startShop({ settings: reporting(receiver.dsn) });
});

afterAll(async () => {
    await shop.stop();
    await receiver.stop();
});

describe('the started Medusa and its worker', () => {
    it('tell two customers and staff apart, also at the same moment', async () => {
        const accounts = accountsOf(shop);
        const [first, second] = await Promise.all(
            ['192.0.2.1', '192.0.2.2'].map(async (address) => ({
                address,
                id: await accounts.makeAccount(newAddress()),
            })),
        );
        const asStaff = await signIn(
            {
                ...shop,
                ask: (place, { headers, ...request } = {}) =>
                    fetch(`${shop.server.address}${place}`, {
                        ...request,
                        headers: {
                            ...Object.fromEntries(new Headers(headers)),
                            'x-forwarded-for': FORGED,
                            'x-visitor-ip': FORGED,
                        },
                    }),
            },
            Role.Owner,
        );
        const ask = async (
            place: string,
            who: { address: string; id: string } | undefined,
        ) =>
            shop.ask(`${place}?search=${encodeURIComponent(SECRETS.name)}`, {
                headers: {
                    authorization: `Bearer ${await accounts.tokenOf(who?.id ?? '')}`,
                    'x-visitor-ip': who?.address ?? '',
                },
            });
        const before = receiver.errors.length;
        const ended = await shop.ask(POINTS, {
            headers: { authorization: 'Bearer invented' },
        });
        expect(ended.status).toBe(401);
        await withoutTables(async () => {
            const answers = await Promise.all([
                ask(POINTS, first),
                ask(SAVED, second),
                asStaff('GET', REVIEWS),
            ]);
            expect(answers.map(({ status }) => status)).toEqual([
                500, 500, 500,
            ]);
        });
        const errors = (await receiver.errorsUntil(before + 3)).slice(before);
        expect(errors).toHaveLength(3);
        for (const error of errors) {
            expect(error).toMatchObject({
                release: 'invented',
                tags: { code: '42P01', program: 'medusa', tag: 'api' },
            });
        }
        const people = errors.map(({ user }) => user);
        for (const who of [first, second]) {
            expect(people).toContainEqual({
                id: who?.id,
                ip_address: who?.address,
            });
        }
        expect(people).toContainEqual({
            id: expect.stringMatching(/^(?!cus_)/) as unknown,
        });
    });

    it('report a listener of the worker that fails', async () => {
        await shop.scope.resolve(Modules.EVENT_BUS).emit({
            data: { [SECRETS.persian]: SECRETS.arabic, name: SECRETS.name },
            name: ShopEvent.MollieMessage,
        });
        expect(
            await reportWith('listener payments/mollie-message'),
        ).toMatchObject({
            exception: { values: [{ type: 'ZodError' }] },
            tags: { program: 'worker' },
            user: {},
        });
    });

    it('sent nothing of a person but the id and the address', () => {
        for (const secret of [
            ...Object.values(SECRETS),
            encodeURIComponent(SECRETS.name),
            'example.test',
            FORGED,
        ]) {
            expect(receiver.text).not.toContain(secret);
        }
    });
});

describe('a row that the database refuses', () => {
    beforeAll(async () => {
        vi.stubEnv('SENTRY_DSN', receiver.dsn);
        vi.stubEnv('SHOP_MODE', ShopMode.Local);
        startReports('invented');
        const database = databaseOf(shop);
        await database.raw(
            'create table person (name text unique, note text check (length(note) < 5))',
        );
        await database('person').insert({ name: SECRETS.name });
    });

    afterAll(() => {
        getCurrentScope().setClient(undefined);
        vi.unstubAllEnvs();
    });

    it.each([
        ['is there already', { name: SECRETS.name }, '23505'],
        ['breaks a rule', { note: SECRETS.persian }, '23514'],
    ])('is reported without its words: it %s', async (what, row, code) => {
        const refusal = await databaseOf(shop)('person')
            .insert(row)
            .then(
                () => null,
                (error: unknown) => error,
            );
        captureError(
            new Error(`Not saved for ${SECRETS.arabic}`, { cause: refusal }),
            { tag: what },
        );
        await flush(5000);
        expect(await reportWith(what)).toMatchObject({ tags: { code } });
        for (const secret of [...Object.values(SECRETS), 'Not saved']) {
            expect(receiver.text).not.toContain(secret);
        }
    });
});

it('does not wait at its stop for a Sentry that never answers', async () => {
    const port = await findFreePort();
    const silent = createServer(() => undefined).listen(port, LOCALHOST);
    await once(silent, 'listening');
    await shop.worker.stop();
    const settings = { ...shop.settings, ...reporting(dsnAt(port)) };
    const server = await Program.started('The silent Medusa', settings);
    onTestFinished(() => server.stop());
    const worker = await Program.started('The silent worker', {
        ...settings,
        WORKER_MODE: WorkerMode.Worker,
    });
    onTestFinished(() => worker.stop());
    const asked = once(silent, 'request');
    await shop.scope.resolve(Modules.EVENT_BUS).emit({
        data: {},
        name: ShopEvent.MollieMessage,
    });
    await asked;
    const start = performance.now();
    await Promise.all([server.stop(), worker.stop()]);
    expect(performance.now() - start).toBeLessThan(LONGEST_STOP_MS);
    expect(worker.lastOutput).toContain('Gracefully shutting down');
    silent.closeAllConnections();
    silent.close();
});
