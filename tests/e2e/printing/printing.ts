import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { readAuthority } from '@minomarkt/infra/local/certificate';
import type { Behaviour } from '@minomarkt/infra/local/printer/page';
import { startPrinter } from '@minomarkt/infra/local/printer/server';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import {
    JobState,
    OrderState,
    PaperLayout,
} from '@minomarkt/shared/values/order';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { OUTPUT_FOLDER, readSetting } from '../fixtures/settings.ts';
import { expect, test as base } from '../fixtures/shop.ts';

const SHOP = fileURLToPath(new URL('../../../', import.meta.url));
const CONNECTOR = 'packages/connector/src/print-connector/main.ts';
const LOCK = path.join(OUTPUT_FOLDER, 'default-printer');
const PRINTING = '/admin/shop/printing';
const LOCK_WAITS_MS = 500;
const TEST_TIME = 240_000;

const Orders = z.object({ orders: z.array(z.object({ id: z.string() })) });
const ShownOrder = z.object({
    id: z.string(),
    number: z.string(),
    pickup: ChosenTime.nullable(),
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
const Saved = z.object({ version: z.string().nullable() });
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
    const answer = await page.request.post(address, { data });
    expect(answer.ok(), `${address} answers ${answer.status()}`).toBe(true);
    return answer.json();
}

async function postConfirmed(
    page: Page,
    address: string,
    data: object,
): Promise<unknown> {
    const asked = await page.request.post(address, { data });
    expect(asked.status()).toBe(409);
    const { code } = Question.parse(await asked.json()).values;
    return post(page, address, { confirmation: code });
}

export async function pairStation(
    owner: Page,
    paper: PaperLayout = PaperLayout.Thermal,
): Promise<Station> {
    const name = `Proefprinter ${randomUUID().slice(0, 8)}`;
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

export async function choosePrinting(
    owner: Page,
    content: object,
): Promise<void> {
    const address = '/admin/shop/settings/printing';
    const stored = await owner.request.get(address);
    const { version } = Saved.parse(await stored.json());
    await post(owner, address, { content, keys: {}, version });
}

async function readOrders(page: Page): Promise<ShownOrder[]> {
    const list = await page.request.get('/admin/orders?fields=id&limit=100');
    const { orders } = Orders.parse(await list.json());
    return Promise.all(
        orders.map(async ({ id }) => {
            const answer = await page.request.get(`/admin/shop/orders/${id}`);
            return ShownOrder.parse(await answer.json());
        }),
    );
}

export async function findOrder(
    page: Page,
    isWanted: (order: ShownOrder) => boolean,
): Promise<ShownOrder> {
    const order = (await readOrders(page)).find(isWanted);
    if (order === undefined) {
        throw new Error('The invented data has no such order.');
    }
    return order;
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
    await endJobs(page, orderId);
    const { id } = Made.parse(
        await post(page, `${PRINTING}/jobs`, {
            orderId,
            requestId: randomUUID(),
        }),
    );
    return id;
}

class PretendPrinter {
    private constructor(
        private readonly folder: string,
        private readonly printer: Awaited<ReturnType<typeof startPrinter>>,
        private readonly authority: string,
    ) {}

    static async start(): Promise<PretendPrinter> {
        const folder = await mkdtemp(path.join(tmpdir(), 'pretend-printer-'));
        const authority = path.join(folder, 'authority.pem');
        await writeFile(authority, await readAuthority());
        const printer = await startPrinter({ escPosPort: 0, folder, port: 0 });
        return new PretendPrinter(folder, printer, authority);
    }

    async behave(behaviour: Behaviour): Promise<void> {
        await fetch(this.printer.page, {
            body: new URLSearchParams({ behaviour }),
            method: 'POST',
        });
    }

    async readReceipt(number: number): Promise<string | null> {
        const answer = await fetch(`${this.printer.page}/receipts/${number}`);
        return answer.ok ? answer.text() : null;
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
                    NODE_EXTRA_CA_CERTS: this.authority,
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
    readonly printer: PretendPrinter;
    readonly station: Station;
}

export const test = base.extend<PrintFixtures>({
    printer: async ({}, use) => {
        const printer = await PretendPrinter.start();
        await use(printer);
        await printer.stop();
    },
    station: [
        async ({ ownerPage }, use) => {
            await takeDefaultPrinter();
            try {
                const station = await pairStation(ownerPage);
                await choosePrinting(ownerPage, {
                    automaticRelease: false,
                    paper: PaperLayout.Thermal,
                    stationId: station.id,
                });
                await use(station);
                await choosePrinting(ownerPage, {
                    automaticRelease: false,
                    stationId: null,
                });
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
