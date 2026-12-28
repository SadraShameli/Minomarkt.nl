import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { expect, test } from '../account/customer-orders.ts';
import { REPORTS_ADDRESS } from '../fixtures/own-programs.ts';
import { chooseBefore, EVERYTHING, NOTHING } from '../measuring/visit.ts';

const NOT_FOUND = 404;
const SENTRY_IN_BROWSER = 'sentry.javascript';
const SECRETS = [
    'Noor van Voorbeeld',
    'سمير المثال',
    'نور نمونه',
    'noor@example.test',
] as const;

const Report = z.looseObject({
    exception: z.object({
        values: z.array(z.looseObject({ value: z.string().optional() })),
    }),
});
const Recording = z.looseObject({
    error_ids: z.array(z.string()),
    replay_id: z.string(),
});
const Received = z.array(
    z.object({ items: z.array(z.looseObject({})), text: z.string() }),
);

async function received(): Promise<z.infer<typeof Received>> {
    const answer = await fetch(REPORTS_ADDRESS);
    return Received.parse(await answer.json());
}

function inventMark(): string {
    return crypto.randomUUID().replaceAll(/[^a-f]/g, '');
}

async function breakPage(page: Page, mark: string): Promise<void> {
    await page.waitForFunction(() => '__sentry_original__' in setTimeout);
    await page.evaluate(
        (words) => {
            setTimeout(() => {
                throw new RangeError(words);
            }, 0);
        },
        [`Invented fault ${mark}`, ...SECRETS].join(', '),
    );
}

async function reportOf(mark: string) {
    const reports = (await received())
        .flatMap(({ items }) => items)
        .flatMap((item) => Report.safeParse(item).data ?? []);
    return reports.find(({ exception }) =>
        exception.values.some(({ value }) => value?.includes(mark)),
    );
}

test.beforeEach(async ({ request }) => {
    const answer = await request.post('/monitoring');
    test.skip(
        answer.status() === NOT_FOUND,
        'This build has no address for reports: bun run test:e2e makes one',
    );
});

test('an error in the browser says whose it was, and nothing else of them', async ({
    account,
    page,
}) => {
    const [first, second] = [inventMark(), inventMark()];
    await account.makeAccount(MessageKind.SignInLinkNew);
    await breakPage(page, first);
    await expect
        .poll(() => reportOf(first))
        .toMatchObject({
            tags: { program: 'browser' },
            user: {
                id: expect.stringMatching(/^cus_/) as unknown,
                ip_address: expect.stringMatching(/^10\./) as unknown,
            },
        });
    await account.signOut();
    await breakPage(page, second);
    await expect
        .poll(async () => (await reportOf(second))?.user)
        .toEqual({ ip_address: expect.stringMatching(/^10\./) as unknown });
    const text = (await received()).map((sent) => sent.text).join('\n');
    for (const secret of SECRETS) {
        expect(text).not.toContain(secret);
    }
});

async function recordingOf(mark: string) {
    const report = await reportOf(mark);
    return (await received())
        .flatMap(({ items }) => items)
        .flatMap((item) => Recording.safeParse(item).data ?? [])
        .find(({ error_ids: ids }) => ids.includes(String(report?.event_id)));
}

test('a recording goes along after a yes to statistics', async ({
    context,
    page,
}) => {
    const mark = inventMark();
    await chooseBefore(context, EVERYTHING);
    await page.goto('/contact/');
    await page.waitForFunction(
        () => sessionStorage.getItem('sentryReplaySession') !== null,
    );
    await breakPage(page, mark);
    await expect.poll(() => recordingOf(mark)).toBeDefined();
    const recording = await recordingOf(mark);
    expect(await reportOf(mark)).toMatchObject({
        tags: { replayId: recording?.replay_id },
    });
});

test('a report names the page, and nothing that stands in its address', async ({
    page,
}) => {
    const mark = inventMark();
    await page.goto(`/en/search/?${mark}=noor`);
    await breakPage(page, mark);
    await expect
        .poll(() => reportOf(mark))
        .toMatchObject({
            tags: { door: '/en/search/', program: 'browser' },
        });
    const text = JSON.stringify(await reportOf(mark));
    expect(text).not.toContain(`${mark}=`);
});

test('no recording is made without that yes', async ({ context, page }) => {
    const mark = inventMark();
    await chooseBefore(context, NOTHING);
    await page.goto('/contact/');
    await breakPage(page, mark);
    await expect.poll(() => reportOf(mark)).toBeDefined();
    expect((await reportOf(mark))?.tags).not.toHaveProperty('replayId');
});

test('Sentry comes after the page itself', async ({ page }) => {
    const codes: Promise<{ code: string; isEarly: boolean }>[] = [];
    let hasLoaded = false;
    page.on('load', () => {
        hasLoaded = true;
    });
    page.on('response', (response) => {
        const isEarly = !hasLoaded;
        if (response.url().includes('/_next/static/')) {
            codes.push(response.text().then((code) => ({ code, isEarly })));
        }
    });
    const mark = inventMark();
    await page.goto('/menu/');
    await breakPage(page, mark);
    await expect.poll(() => reportOf(mark)).toBeDefined();
    const withSentry = (await Promise.all(codes)).filter(({ code }) =>
        code.includes(SENTRY_IN_BROWSER),
    );
    expect(withSentry.length).toBeGreaterThan(0);
    expect(withSentry.filter(({ isEarly }) => isEarly)).toEqual([]);
});
