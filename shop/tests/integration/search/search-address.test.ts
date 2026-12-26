import { afterAll, beforeAll, expect, it } from 'vitest';

import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { type StartedShop, startShop } from '../start.ts';

let shop: StartedShop;

function send(word: string, results: number): Promise<Response> {
    return shop.ask('/store/shop/search/words', {
        body: JSON.stringify({ results, word }),
        headers: { 'content-type': 'application/json' },
        method: 'POST',
    });
}

beforeAll(async () => {
    shop = await startShop();
});

afterAll(async () => {
    await shop?.stop();
});

it.each(['', '?word=', '?word=%21%21', `?word=${'a'.repeat(101)}`])(
    'finds nothing for the question "%s"',
    async (question) => {
        const answer = await shop.ask(`/store/shop/search${question}`);
        expect(answer.status).toBe(200);
        await expect(answer.json()).resolves.toEqual({
            dishIds: [],
            packageIds: [],
        });
    },
);

it('counts a word once more, without anything of the visitor', async () => {
    for (const results of [3, 5]) {
        const answer = await send('Kapsalon', results);
        await expect(answer.json()).resolves.toEqual({ received: true });
    }
    await send('noor@example.test', 0);
    const words = await shop.scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listSearchWords();
    expect(words).toHaveLength(1);
    expect(words[0]).toMatchObject({
        results: 5,
        times: 2,
        words: 'kapsalon',
    });
});

it('stays closed without the key of the site', async () => {
    const answer = await fetch(
        `${shop.server.address}/store/shop/search?word=kip`,
        { headers: { 'x-publishable-api-key': shop.publishableKey } },
    );
    expect(answer.ok).toBe(false);
});
