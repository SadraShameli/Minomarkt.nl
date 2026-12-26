import { randomUUID } from 'node:crypto';

import { OrderState } from '@minomarkt/shared/values/order';

import { expect, findOrder, type ShownOrder, test } from './printing.ts';

const isPickedUp = ({ state }: ShownOrder): boolean =>
    state === OrderState.PickedUp;

test('a receipt can be downloaded on both papers with one number (scenario 17)', async ({
    staffPage,
}) => {
    const order = await findOrder(staffPage, isPickedUp);
    const address = `/admin/shop/orders/${order.id}/receipt`;
    const numbers: string[] = [];
    for (const paper of ['a4', 'thermal']) {
        const page = await staffPage.request.get(
            `${address}?kind=html&paper=${paper}`,
        );
        const [number = ''] =
            /BON-\d{4}-\d{5}/.exec(await page.text()) ?? [];
        numbers.push(number);
        for (const [kind, start] of [
            ['pdf', '%PDF'],
            ['png', '\u0089PNG'],
        ] as const) {
            const file = await staffPage.request.get(
                `${address}?kind=${kind}&paper=${paper}`,
            );
            expect(file.ok()).toBe(true);
            const bytes = (await file.body()).subarray(0, 4);
            expect(bytes.toString('latin1')).toBe(start);
        }
    }
    expect(numbers[0]).not.toBe('');
    expect(new Set(numbers).size).toBe(1);
});

test('staff download from the order page', async ({ staffPage }) => {
    const order = await findOrder(staffPage, isPickedUp);
    await staffPage.goto(`/app/orders/${order.id}`);
    const download = staffPage.waitForEvent('download');
    await staffPage.getByRole('button', { name: /^PDF: Bon/ }).click();
    expect((await download).suggestedFilename()).toMatch(
        /^minomarkt-bon-\d{4}-\d{2}-\d{2}-bestelling-\d+-a4\.pdf$/,
    );
});

test('a company gets one invoice (scenario 19)', async ({ staffPage }) => {
    const order = await findOrder(staffPage, isPickedUp);
    const company = `Voorbeeld ${randomUUID().slice(0, 8)} B.V.`;
    const make = async (): Promise<void> => {
        await staffPage
            .getByRole('button', { name: 'Factuur maken…' })
            .click();
        const drawer = staffPage.getByRole('dialog');
        await drawer.getByLabel('Bedrijfsnaam').fill(company);
        await drawer.getByLabel('Straat en huisnummer').fill('Voorbeeldweg 2');
        await drawer.getByLabel('Postcode').fill('1234 AB');
        await drawer.getByLabel('Plaats').fill('Voorbeeldstad');
        await drawer.getByRole('button', { name: 'Factuur maken' }).click();
        await expect(drawer).toBeHidden();
    };
    await staffPage.goto(`/app/orders/${order.id}`);
    await make();
    const invoices = staffPage
        .getByRole('listitem')
        .filter({ hasText: /FACTUUR-\d{4}-\d{5}/ });
    await expect(invoices.first()).toBeVisible();
    const number = await invoices.count();
    await make();
    await expect(invoices).toHaveCount(number);
});

test('a receipt stays closed without the private key (scenario 23)', async ({
    page,
    staffPage,
}) => {
    const { number } = await findOrder(staffPage, isPickedUp);
    const ask = async (asked: string, question: string) => {
        const answer = await page.request.get(
            `/afrekenen/order-received/${asked}/bon/${question}`,
        );
        return { status: answer.status(), text: await answer.text() };
    };
    const unknown = await ask('999999999', '');
    expect(unknown.status).toBe(404);
    expect(await ask(number, '')).toEqual(unknown);
    expect(await ask(number, '?key=verkeerd')).toEqual(unknown);
});
