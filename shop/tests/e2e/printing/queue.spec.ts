import { randomUUID } from 'node:crypto';

import { JobState, OrderState } from '@minomarkt/shared/values/order';

import { FlowTag } from '@minomarkt/tests/flows';
import { expectAccessible } from '../fixtures/accessibility.ts';
import {
    expect,
    findOrder,
    printOrder,
    readJobs,
    type ShownOrder,
    test,
} from './printing.ts';

const isPrintable = ({ state }: ShownOrder): boolean =>
    state === OrderState.Preparing || state === OrderState.Ready;

test('the queue shows its parts, and says when nothing is there', async ({
    staffPage,
}) => {
    await staffPage.goto('/app/bonnen');
    await expect(
        staffPage.getByRole('heading', { exact: true, name: 'Bonnen' }),
    ).toBeVisible();
    for (const name of [
        'Printwachtrij',
        'Aandacht nodig',
        'Verzonden en geannuleerd',
        'Alle taken',
    ]) {
        await expect(staffPage.getByRole('tab', { name })).toBeVisible();
    }
    await staffPage
        .getByPlaceholder(/Zoek op bestelnummer/)
        .fill('deze bestelling is er niet');
    await expect(
        staffPage.getByText('Geen printtaken in deze weergave.'),
    ).toBeVisible();
});

test('the sound is off until someone switches it on', async ({ staffPage }) => {
    await staffPage.goto('/app/bonnen');
    await expect(
        staffPage.getByRole('switch', { name: 'Geluid bij nieuwe taken' }),
    ).not.toBeChecked();
});

test('a test receipt opens without a printer (scenario 16)', async ({
    staffPage,
}) => {
    await staffPage.goto('/app/bonnen');
    const link = staffPage.getByRole('link', { name: 'Testbon / PDF' });
    const address = await link.getAttribute('href');
    const answer = await staffPage.request.get(address ?? '');
    expect(answer.ok()).toBe(true);
    const text = await answer.text();
    expect(text).toContain('Bonprinter werkt.');
    expect(text).toContain('TEST');
});

test(
    'staff cancel a waiting job and ask a new one (scenarios 2, 5 and 9)',
    { tag: FlowTag.Printing },
    async ({ staffPage, station }) => {
        const order = await findOrder(staffPage, isPrintable);
        const jobId = await printOrder(staffPage, order);
        const second = await staffPage.request.post(
            '/admin/shop/printing/jobs',
            {
                data: {
                    orderId: order.id,
                    requestId: randomUUID(),
                },
            },
        );
        expect(second.ok()).toBe(false);

        await staffPage.goto('/app/bonnen');
        await staffPage
            .getByPlaceholder(/Zoek op bestelnummer/)
            .fill(jobId);
        const row = staffPage.getByRole('row', {
            name: new RegExp(`#${order.number}`),
        });
        await expect(row).toContainText('In de wachtrij');
        await expect(row).toContainText(station.name);
        await expectAccessible(staffPage, { within: 'main' });
        await row.getByRole('button', { name: 'Annuleren' }).click();
        await expect
            .poll(async () => (await readJobs(staffPage, order.id))[0]?.state)
            .toBe(JobState.Cancelled);
        await staffPage
            .getByRole('tab', { name: 'Verzonden en geannuleerd' })
            .click();
        await row
            .getByRole('button', { name: 'Nieuwe afdrukopdracht' })
            .click();
        await expect
            .poll(async () =>
                (await readJobs(staffPage, order.id)).filter(
                    ({ state }) => state === JobState.Queued,
                ),
            )
            .toHaveLength(1);
    },
);

test('the preview shows the receipt and changes no job', async ({
    staffPage,
    station,
}) => {
    const order = await findOrder(staffPage, isPrintable);
    const jobId = await printOrder(staffPage, order);
    await staffPage.goto('/app/bonnen');
    await staffPage.getByPlaceholder(/Zoek op bestelnummer/).fill(jobId);
    await staffPage
        .getByRole('button', { name: new RegExp(`^#${order.number}`) })
        .click();
    const preview = staffPage.frameLocator(
        `iframe[title="Bonvoorbeeld #${order.number}"]`,
    );
    await expect(preview.getByText(`#${order.number}`)).toBeVisible();
    await expect(
        staffPage.getByRole('region', { name: 'Bonvoorbeeld' }),
    ).toContainText('Printtaak aangemaakt');
    const [job] = await readJobs(staffPage, order.id);
    expect(job?.state).toBe(JobState.Queued);
    expect(station.name).not.toBe('');
});
