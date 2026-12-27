import { randomUUID } from 'node:crypto';

import { z } from 'zod';

import { test } from '../content/content-test.ts';
import { expect } from '../fixtures/shop.ts';
import { LONGEST_FOLLOWING, ONE_PROJECT, onSite, openOnce } from './look.ts';

const Photos = z.object({
    docs: z.array(z.object({ oldAddress: z.string() })),
});

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'An address gives every browser the same answer.',
    );
});

test('the owner sees an unknown address with its number of times, without what stands after it', async ({
    content,
    request,
}) => {
    test.setTimeout(3 * LONGEST_FOLLOWING.timeout);
    const address = `/onbekend-${randomUUID()}/`;
    for (const after of ['', '?key=geheim&mail=iemand@example.test']) {
        expect(await openOnce(request, onSite(`${address}${after}`))).toEqual({
            goesTo: null,
            status: 404,
        });
    }
    await expect(async () => {
        const kept = await content.find(
            'unknown-addresses',
            'address',
            address,
        );
        expect(kept).toMatchObject({ address, times: 2 });
        expect(JSON.stringify(kept)).not.toMatch(/geheim|example\.test/);
        await content.ask('DELETE', `/unknown-addresses/${kept.id}`);
    }).toPass(LONGEST_FOLLOWING);
});

for (const address of [
    '/wp-login.php',
    '/wp-admin/',
    '/xmlrpc.php',
    '/wp-json/wp/v2/users',
    '/author/iemand/',
    '/product/bestaat-echt-niet/',
]) {
    test(`${address} is a real 404`, async ({ request }) => {
        const answer = await request.get(onSite(address));
        expect(answer.status()).toBe(404);
    });
}

test('an old photo is shown, also in a smaller size', async ({
    content,
    request,
}) => {
    const answer = await content.ask(
        'GET',
        '/media?depth=0&limit=1&where[oldAddress][exists]=true',
    );
    const [photo] = Photos.parse(await answer.json()).docs;
    test.skip(photo === undefined, 'No photo has an old address.');
    const { oldAddress = '' } = photo ?? {};
    for (const address of [
        oldAddress,
        oldAddress.replace(/(\.\w+)$/, '-300x200$1'),
    ]) {
        const { goesTo, status } = await openOnce(request, onSite(address));
        expect(status, address).toBe(308);
        const shown = await request.get(onSite(goesTo ?? ''));
        expect(shown.status()).toBe(200);
        expect(shown.headers()['content-type']).toMatch(/^image\//);
    }
});

test('a program for passwords finds where to change one', async ({
    request,
}) => {
    expect(
        await openOnce(request, onSite('/.well-known/change-password')),
    ).toEqual({ goesTo: '/account/bewerken/', status: 307 });
});
