import { expect, test } from '../fixtures/shop.ts';
import { ONE_PROJECT, onSite, openOnce } from './look.ts';

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'An address gives every browser the same answer.',
    );
});

for (const address of ['/onbekend/foto.jpg', '/gerecht/bestaat-echt-niet/']) {
    test(`${address} is a real 404`, async ({ request }) => {
        const answer = await request.get(onSite(address));
        expect(answer.status()).toBe(404);
    });
}

test('a program for passwords finds where to change one', async ({
    request,
}) => {
    expect(
        await openOnce(request, onSite('/.well-known/change-password')),
    ).toEqual({ goesTo: '/account/bewerken/', status: 307 });
});
