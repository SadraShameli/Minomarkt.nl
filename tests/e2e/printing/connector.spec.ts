import { randomUUID } from 'node:crypto';

import { Behaviour } from '@minomarkt/infra/local/printer/page';
import { momentOf } from '@minomarkt/shared/dates';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import {
    JobState,
    OrderState,
    PaperLayout,
} from '@minomarkt/shared/values/order';
import { FlowTag } from '@minomarkt/tests/flows';
import { z } from 'zod';

import {
    choosePrinting,
    expect,
    findOrder,
    pairStation,
    printOrder,
    readJobs,
    type ShownOrder,
    test,
    withdrawStation,
} from './printing.ts';

const Claimed = z.object({
    job: z.object({
        attempt: z.int(),
        id: z.string(),
        leaseToken: z.string(),
    }),
});

const LEASE_AND_MORE = 130_000;

const isPrintable = ({ state }: ShownOrder): boolean =>
    state === OrderState.Received;

test.describe.configure({ mode: 'serial', timeout: 240_000 });

test.skip(
    ({ browserName, isMobile }) => browserName !== 'chromium' || isMobile,
    'The connector is no screen: one browser is enough.',
);

test(
    'the unchanged connector prints a receipt once (scenarios 8 and 12)',
    { tag: FlowTag.Printing },
    async ({ printer, staffPage, station }) => {
        const order = await findOrder(staffPage, isPrintable);
        const jobId = await printOrder(staffPage, order);
        expect(await printer.connect(station)).toContain(
            `${jobId}: ${JobState.Submitted}`,
        );
        await printer.connect(station);
        const receipt = await printer.readReceipt(1);
        expect(receipt).toContain(`#${order.number}`);
        expect(receipt).toContain('Waarvan btw 9%');
        expect(await printer.readReceipt(2)).toBeNull();
        const [job] = await readJobs(staffPage, order.id);
        expect(job?.state).toBe(JobState.Submitted);
    },
);

test('a receipt is drawn as a PDF for an A4 printer', async ({
    ownerPage,
    printer,
    staffPage,
    station,
}) => {
    const sheet = await pairStation(ownerPage, PaperLayout.A4);
    await choosePrinting(ownerPage, {
        paper: PaperLayout.A4,
        stationId: sheet.id,
    });
    const order = await findOrder(staffPage, isPrintable);
    const jobId = await printOrder(staffPage, order);
    expect(await printer.connect(sheet, 'ipp')).toContain(
        `${jobId}: ${JobState.Submitted}`,
    );
    expect(await printer.readReceipt(1)).toMatch(/^%PDF/);
    await withdrawStation(ownerPage, sheet);
    await choosePrinting(ownerPage, {
        paper: PaperLayout.Thermal,
        stationId: station.id,
    });
});

test(
    'a broken connection leaves an uncertain job, and staff must look first (scenarios 6 and 7)',
    { tag: FlowTag.Printing },
    async ({ printer, staffPage, station }) => {
        const order = await findOrder(staffPage, isPrintable);
        await printOrder(staffPage, order);
        await printer.behave(Behaviour.Halfway);
        await printer.connect(station);
        await printer.behave(Behaviour.Printed);
        await printer.connect(station);
        const [job] = await readJobs(staffPage, order.id);
        expect(job?.state).toBe(JobState.Uncertain);

        await staffPage.goto('/app/bonnen');
        await staffPage
            .getByPlaceholder(/Zoek op bestelnummer/)
            .fill(job?.id ?? '');
        await staffPage
            .getByRole('button', { name: 'Opnieuw proberen' })
            .click();
        const question = staffPage.getByRole('alertdialog');
        await expect(question).toContainText(
            'De printer kan deze bon al hebben afgedrukt.',
        );
        await question
            .getByRole('button', { name: 'Opnieuw proberen' })
            .click();
        await expect(question).toBeHidden();
        await printer.connect(station);
        await expect
            .poll(async () => (await readJobs(staffPage, order.id))[0]?.state)
            .toBe(JobState.Submitted);
    },
);

test('an order that changed is not printed (scenario 4)', async ({
    printer,
    staffPage,
    station,
}) => {
    const order = await findOrder(staffPage, isPrintable);
    const { day, start } = ChosenTime.parse(order.pickup);
    await printOrder(staffPage, order);
    const delayed = await staffPage.request.post(
        `/admin/shop/orders/${order.id}/delay`,
        {
            data: {
                key: randomUUID(),
                seenStart: momentOf(day, start).toISOString(),
                seenState: order.state,
            },
        },
    );
    expect(delayed.ok()).toBe(true);
    await printer.connect(station);
    expect(await printer.readReceipt(1)).toBeNull();
    const [job] = await readJobs(staffPage, order.id);
    expect(job).toMatchObject({
        message:
            'Bestelling gewijzigd. Annuleer deze taak en maak een nieuwe afdrukopdracht.',
        state: JobState.Failed,
    });
});

test('two connectors of one station print each receipt once (scenario 11)', async ({
    ownerPage,
    printer,
    staffPage,
    station,
}) => {
    const other = await pairStation(ownerPage);
    const order = await findOrder(staffPage, isPrintable);
    const jobId = await printOrder(staffPage, order);
    expect(await printer.connect(other)).not.toContain(jobId);
    const said = await Promise.all([
        printer.connect(station, 'escPos', 'one'),
        printer.connect(station, 'escPos', 'two'),
    ]);
    expect(said.filter((text) => text.includes(jobId))).toHaveLength(1);
    expect(await printer.readReceipt(2)).toBeNull();
    await withdrawStation(ownerPage, other);
});

test('a wrong key learns nothing (scenario 10)', async ({
    printer,
    staffPage,
    station,
}) => {
    const order = await findOrder(staffPage, isPrintable);
    const jobId = await printOrder(staffPage, order);
    const stranger = { id: station.id, key: 'a'.repeat(64) };
    const said = await printer.connect(stranger);
    expect(said).toContain('401');
    expect(said).not.toContain(jobId);
    expect(await printer.readReceipt(1)).toBeNull();
});

test('a connector that stops while it sends leaves the job uncertain (scenario 7)', async ({
    page,
    staffPage,
    station,
}) => {
    const order = await findOrder(staffPage, isPrintable);
    const jobId = await printOrder(staffPage, order);
    const headers = {
        'x-mino-print-key': station.key,
        'x-mino-print-station': station.id,
    };
    const call = async (action: string, data: object) =>
        page.request.post(`/wp-json/mino/v1/print/connector/${action}`, {
            data,
            headers,
        });
    const { job } = Claimed.parse(await (await call('claim', {})).json());
    expect(job.id).toBe(jobId);
    const { attempt, leaseToken } = job;
    const begun = await call('begin', { attempt, jobId, leaseToken });
    expect(begun.ok()).toBe(true);
    await staffPage.waitForTimeout(LEASE_AND_MORE);
    const [shown] = await readJobs(staffPage, order.id);
    expect(shown?.state).toBe(JobState.Uncertain);
    const told = await call('result', {
        attempt,
        jobId,
        leaseToken,
        message: 'Niet afgedrukt.',
        printerJobId: '',
        status: JobState.Failed,
    });
    expect(told.ok()).toBe(true);
});
