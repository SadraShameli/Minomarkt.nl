import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { loadavg } from 'node:os';
import { z } from 'zod';

import { Gateway } from './server/gateway.ts';
import { FILES, OUTPUT, PROXY_VARIABLE, SITE } from './server/run.ts';
import { SlowAnswers } from './server/slow-answers.ts';
import { askShop, TestServer } from './server/test-server.ts';
import { warmUp } from './server/warm-up.ts';
import { Catalogue, catalogueSchema } from './shop/catalogue.ts';

const cleaned = z.object({
    counters: z.number(),
    left: z.literal(0),
    orders: z.number(),
    sessions: z.number(),
});

const payments = z.object({
    hasLiveKey: z.literal(false),
    hasTestKey: z.literal(true),
    host: z.literal(SITE.host),
    isTestMode: z.literal(true),
});

function report(text: string): void {
    process.stdout.write(`${text}\n`);
}

function reportLoad(): void {
    const [now = 0] = loadavg();
    report(`The load of this computer is ${Math.round(now)}.`);
}

async function clean(moment: string): Promise<void> {
    const { orders, sessions } = cleaned.parse(await askShop('clean'));
    report(
        `${moment}: removed ${orders} test orders and ${sessions} test carts.`,
    );
}

async function refuseRealPayments(): Promise<void> {
    if (!payments.safeParse(await askShop('payments')).success) {
        throw new Error('Mollie is not in test mode here. Nothing was tested.');
    }
}

async function close(server: TestServer): Promise<void> {
    try {
        await clean('After the tests');
    } finally {
        await server.stop();
    }
}

export default async function setUp(): Promise<() => Promise<void>> {
    const run = randomBytes(4).toString('hex');
    await mkdir(OUTPUT, { recursive: true });
    const server = await TestServer.of(run);
    const build = await server.build();
    try {
        const port = await server.start();
        await refuseRealPayments();
        const [catalogue] = await Promise.all([
            askShop('catalogue'),
            clean('Before the tests'),
        ]);
        const menu = catalogueSchema.parse(catalogue);
        await writeFile(FILES.catalogue, JSON.stringify(menu));
        const { choiceDish, choicePackage, pages } = new Catalogue(menu);
        await warmUp(port, [
            pages.home,
            choiceDish.url,
            choicePackage.url,
            pages.shop,
            pages.cart,
        ]);
        const gateway = await Gateway.open(port);
        process.env[PROXY_VARIABLE] = gateway.address;
        report(`The site under test is commit ${build.slice(0, 8)}.`);
        reportLoad();

        return async () => {
            gateway.close();
            reportLoad();
            report(SlowAnswers.summary());
            await close(server);
            if ((await server.build()) !== build) {
                throw new Error(
                    'The local site changed during the tests. Run them again.',
                );
            }
        };
    } catch (error) {
        await server.stop();
        throw error;
    }
}
