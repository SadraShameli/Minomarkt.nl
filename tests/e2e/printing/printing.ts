import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import {
    JobState,
    OrderState,
    PaperLayout,
    WayToPay,
} from '@minomarkt/shared/values/order';
import {
    type Behaviour,
    type PretendPrinter,
    startPrinter,
} from '@minomarkt/tests/fakes/printer';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { takeSteps } from '../customers/invented.ts';
import { forgetSharedLimits } from '../fixtures/limits.ts';
import { OUTPUT_FOLDER, readSetting } from '../fixtures/settings.ts';
import { expect, test as base } from '../fixtures/shop.ts';
import type { CartWish, Store } from '../fixtures/store.ts';

const SHOP = fileURLToPath(new URL('../../../', import.meta.url));
const CONNECTOR = 'apps/print-connector/src/main.ts';
const LOCK = path.join(OUTPUT_FOLDER, 'default-printer');
const PRINTING = '/admin/shop/printing';
const SETTINGS = '/admin/shop/settings/printing';
const LOCK_WAITS_MS = 500;
const TEST_TIME = 240_000;

const ShownOrder = z.object({
    id: z.string(),
    number: z.string(),
    pickup: z.nullable(ChosenTime),
    receipts: z.array(z.object({ id: z.string(), number: z.string() })),
    receivedAt: z.string().nullable(),
    state: z.enum(OrderState),
});
export type ShownOrder = z.infer<typeof ShownOrder>;

const Question = z.object({ values: z.object({ code: z.string() }) });
const Paired = z.object({
    key: z.string(),
    station: z.object({ id: z.string() }),
});
const Board = z.object({
    jobs: z.array(
        z.object({
            id: z.string(),
            message: z.string(),
            orderId: z.string(),
            state: z.enum(JobState),
        }),
    ),
});
const Saved = z.object({
    content: z.record(z.string(), z.unknown()),
    version: z.string().nullable(),
});
const Made = z.object({ id: z.string() });

export interface Station {
    readonly id: string;
    readonly key: string;
    readonly name: string;
}

async function post(
    page: Page,
    address: string,
    data: object,
): Promise<unknown> {
    await forgetSharedLimits();
    const answer = await page.request.post(address, { data });
    expect(answer.ok(), `${address} answers ${answer.status()}`).toBe(true);
    return answer.json();
}

async function postConfirmed(
    page: Page,
    address: string,
    data: object,
): Promise<unknown> {
    await forgetSharedLimits();
    const asked = await page.request.post(address, { data });
    expect(asked.status()).toBe(409);
    const { code } = Question.parse(await asked.json()).values;
    return post(page, address, { confirmation: code });
}

export async function pairStation(
    owner: Page,
    paper: PaperLayout = PaperLayout.Thermal,
): Promise<Station> {
    const name = `Proefprinter ${crypto.randomUUID().slice(0, 8)}`;
    const { key, station } = Paired.parse(
        await postConfirmed(owner, `${PRINTING}/stations`, { name, paper }),
    );
    return { id: station.id, key, name };
}

export async function withdrawStation(
    owner: Page,
    { id }: Station,
): Promise<void> {
    await postConfirmed(owner, `${PRINTING}/stations/${id}/revoke`, {});
}

async function readPrinting(owner: Page): Promise<z.infer<typeof Saved>> {
    const stored = await owner.request.get(SETTINGS);
    return Saved.parse(await stored.json());
}

export async function choosePrinting(
    owner: Page,
    content: object,
): Promise<void> {
    const { version } = await readPrinting(owner);
    await post(owner, SETTINGS, { content, keys: {}, version });
}

const STEPS: readonly OrderState[] = [
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.PickedUp,
];

export async function makeOrder(
    store: Store,
    page: Page,
    state: OrderState = OrderState.Received,
    wish: CartWish = {},
): Promise<ShownOrder> {
    const { orderId } = await store.order(WayToPay.Cash, wish);
    const last = STEPS.indexOf(state);
    await takeSteps(page, orderId, STEPS.slice(0, last + 1));
    const answer = await page.request.get(`/admin/shop/orders/${orderId}`);
    return ShownOrder.parse(await answer.json());
}

export async function readJobs(page: Page, orderId: string) {
    const answer = await page.request.get(`${PRINTING}/board?order=${orderId}`);
    return Board.parse(await answer.json()).jobs;
}

async function endJobs(page: Page, orderId: string): Promise<void> {
    for (const { id, state } of await readJobs(page, orderId)) {
        if (state === JobState.Uncertain) {
            await postConfirmed(page, `${PRINTING}/jobs/${id}/retry`, {});
        }
        if (state !== JobState.Submitted && state !== JobState.Cancelled) {
            await post(page, `${PRINTING}/jobs/${id}/cancel`, {});
        }
    }
}

export async function printOrder(
    page: Page,
    { id: orderId }: ShownOrder,
): Promise<string> {
    await expect
        .poll(async () => (await readJobs(page, orderId)).length)
        .toBeGreaterThan(0);
    await endJobs(page, orderId);
    const requestId = crypto.randomUUID();
    let made: unknown;
    await expect(async () => {
        made = await post(page, `${PRINTING}/jobs`, { orderId, requestId });
    }).toPass();
    return Made.parse(made).id;
}

class TestPrinter {
    private constructor(
        private readonly folder: string,
        private readonly printer: PretendPrinter,
    ) {}

    static async start(): Promise<TestPrinter> {
        const folder = await mkdtemp(path.join(tmpdir(), 'pretend-printer-'));
        return new TestPrinter(folder, await startPrinter());
    }

    behave(behaviour: Behaviour): void {
        this.printer.behave(behaviour);
    }

    readReceipt(number: number): string | null {
        return this.printer.receipts[number - 1] ?? null;
    }

    async connect(
        { id, key }: Pick<Station, 'id' | 'key'>,
        by: 'escPos' | 'ipp' = 'escPos',
        journal = id,
    ): Promise<string> {
        const connector = spawn(
            process.execPath,
            [
                CONNECTOR,
                '--once',
                '--site',
                readSetting('SITE_ADDRESS'),
                '--station',
                id,
                '--printer',
                this.printer[by],
                '--journal',
                path.join(this.folder, `${journal}.sqlite`),
            ],
            {
                cwd: SHOP,
                env: {
                    HOME: process.env.HOME,
                    MINO_PRINT_KEY: key,
                    NODE_ENV: 'production',
                    PATH: process.env.PATH,
                    TMPDIR: this.folder,
                },
            },
        );
        let said = '';
        for (const stream of [connector.stdout, connector.stderr]) {
            stream.on('data', (part: Buffer) => {
                said += part.toString();
            });
        }
        await new Promise((resolve) => {
            connector.once('close', resolve);
        });
        return said;
    }

    async stop(): Promise<void> {
        await this.printer.stop();
        await rm(this.folder, { force: true, recursive: true });
    }
}

async function takeDefaultPrinter(): Promise<void> {
    await mkdir(OUTPUT_FOLDER, { recursive: true });
    for (;;) {
        try {
            await mkdir(LOCK);
            return;
        } catch {
            await wait(LOCK_WAITS_MS);
        }
    }
}

interface PrintFixtures {
    readonly printer: TestPrinter;
    readonly station: Station;
}

export const test = base.extend<PrintFixtures>({
    printer: async ({}, use) => {
        const printer = await TestPrinter.start();
        await use(printer);
        await printer.stop();
    },
    station: [
        async ({ ownerPage }, use) => {
            await takeDefaultPrinter();
            try {
                const { content: before } = await readPrinting(ownerPage);
                const station = await pairStation(ownerPage);
                await choosePrinting(ownerPage, {
                    automaticRelease: false,
                    paper: PaperLayout.Thermal,
                    stationId: station.id,
                });
                await use(station);
                await choosePrinting(ownerPage, before);
                const { stations } = z
                    .object({ stations: z.array(z.object({ id: z.string() })) })
                    .parse(
                        await (
                            await ownerPage.request.get(`${PRINTING}/board`)
                        ).json(),
                    );
                if (stations.some(({ id }) => id === station.id)) {
                    await withdrawStation(ownerPage, station);
                }
            } finally {
                await rm(LOCK, { force: true, recursive: true });
            }
        },
        { timeout: TEST_TIME },
    ],
});

export { expect } from '../fixtures/shop.ts';
