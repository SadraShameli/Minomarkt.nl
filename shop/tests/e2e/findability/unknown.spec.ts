import { randomUUID } from 'node:crypto';

import { test } from '../content/content-test.ts';
import { expect } from '../fixtures/shop.ts';
import { LONGEST_FOLLOWING, ONE_PROJECT, onSite, openOnce } from './look.ts';

const PHOTO = '/wp-content/uploads/proefkeuken/pizza-zonnewijzer';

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
    '/in-de-maak/',
    '/voor-later/',
]) {
    test(`${address} is a real 404`, async ({ request }) => {
        const answer = await request.get(onSite(address));
        expect(answer.status()).toBe(404);
    });
}

for (const address of [`${PHOTO}.webp`, `${PHOTO}-300x200.webp`]) {
    test(`the old photo ${address} is shown`, async ({ request }) => {
        const { goesTo, status } = await openOnce(request, onSite(address));
        expect(status).toBe(308);
        const photo = await request.get(onSite(goesTo ?? ''));
        expect(photo.status()).toBe(200);
        expect(photo.headers()['content-type']).toMatch(/^image\//);
    });
}

test('a program for passwords finds where to change one', async ({
    request,
}) => {
    expect(
        await openOnce(request, onSite('/.well-known/change-password')),
    ).toEqual({ goesTo: '/account/bewerken/', status: 307 });
});
