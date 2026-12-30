import { OrderState } from '@minomarkt/shared/values/order';

import { expect, makeOrder, test } from './printing.ts';

test('a receipt can be downloaded on both papers with one number (scenario 17)', async ({
    staffPage,
    store,
}) => {
    const order = await makeOrder(store, staffPage, OrderState.PickedUp);
    const address = `/admin/shop/orders/${order.id}/receipt`;
    const numbers: string[] = [];
    for (const paper of ['a4', 'thermal']) {
        const page = await staffPage.request.get(
            `${address}?kind=html&paper=${paper}`,
        );
        const [number = ''] = /BON-\d{4}-\d{5}/.exec(await page.text()) ?? [];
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

test('staff download from the order page', async ({ staffPage, store }) => {
    const order = await makeOrder(store, staffPage, OrderState.PickedUp);
    await staffPage.goto(`/app/orders/${order.id}`);
    const download = staffPage.waitForEvent('download');
    await staffPage.getByRole('button', { name: /^PDF: Bon/ }).click();
    expect((await download).suggestedFilename()).toMatch(
        /^minomarkt-bon-\d{4}-\d{2}-\d{2}-bestelling-\d+-a4\.pdf$/,
    );
});

test('a receipt stays closed without the private key (scenario 23)', async ({
    page,
    staffPage,
    store,
}) => {
    const { number } = await makeOrder(store, staffPage, OrderState.PickedUp);
    const ask = async (asked: string, question: string) => {
        const answer = await page.request.get(
            `/afrekenen/bestelling-ontvangen/${asked}/bon/${question}`,
        );
        return { status: answer.status(), text: await answer.text() };
    };
    const unknown = await ask('999999999', '');
    expect(unknown.status).toBe(404);
    expect(await ask(number, '')).toEqual(unknown);
    expect(await ask(number, '?code=verkeerd')).toEqual(unknown);
});
