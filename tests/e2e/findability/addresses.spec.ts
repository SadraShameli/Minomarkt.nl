import { expect, test } from '../fixtures/shop.ts';
import { categoryPage } from '../menu/shop-data.ts';
import { expectOneStep, ONE_PROJECT, onSite, openOnce } from './look.ts';

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'An address gives every browser the same answer.',
    );
});

test('Next.js takes double slashes out when nothing in front does', async ({
    request,
}) => {
    expect(await openOnce(request, onSite('//oude-winkel//'))).toEqual({
        goesTo: '/oude-winkel/',
        status: 308,
    });
});

test('an address without its slash gets it in one step', async ({
    request,
}) => {
    await expectOneStep(request, '/contact', '/contact/');
});

test('an address finds its page in one step, however it is written', async ({
    menu,
    request,
}) => {
    const [category] = await menu.categories();
    if (category === undefined) {
        throw new Error('The menu has no category.');
    }
    const right = categoryPage(category);
    for (const written of [right.slice(0, -1), right.toUpperCase()]) {
        await expectOneStep(request, written, right);
        await expectOneStep(
            request,
            `${written}?utm_source=qr&utm_medium=tas`,
            `${right}?utm_source=qr&utm_medium=tas`,
        );
    }
});

test('words of a campaign do not move a page', async ({ request }) => {
    for (const address of [
        '/?utm_source=google&utm_medium=organic&utm_campaign=proef',
        '/menu/?utm_source=google&utm_medium=organic&utm_campaign=proef',
        '/welkom/?utm_source=qr',
        '/producten/?proef=12',
    ]) {
        expect(await openOnce(request, onSite(address)), address).toEqual({
            goesTo: null,
            status: 200,
        });
    }
});
