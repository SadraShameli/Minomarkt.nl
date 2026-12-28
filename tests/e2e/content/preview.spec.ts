import { z } from 'zod';

import { siteAddress } from '../pages/content.ts';
import { expect, ownName, test } from './content-test.ts';

test('the owner sees a draft next to the form', async ({ content }) => {
    const title = ownName('In de maak');
    const { id } = await content.make('pages', { _status: 'draft', title });
    await content.open(`/collections/pages/${id}`);
    const { page } = content;
    const preview = page.locator('iframe');
    await expect(async () => {
        if (!(await preview.isVisible())) {
            await page.locator('#live-preview-toggler').click();
        }
        await expect(preview).toBeVisible({ timeout: 1000 });
    }).toPass();
    const shown = page.frameLocator('iframe').getByRole('heading', {
        level: 1,
    });
    await expect(shown).toHaveText(title);
    const changed = ownName('Bijna klaar');
    await page.locator('#field-title').fill(changed);
    await page.locator('#action-save-draft').click();
    await expect(shown).toHaveText(changed);
});

test('a preview is for the owner only and stays out of Google', async ({
    content,
    newVisitor,
    staffPage,
}) => {
    const title = ownName('Nog geheim');
    const { id } = await content.make('pages', { _status: 'draft', title });
    const address = siteAddress(`/voorbeeld/nl/pages/${id}/`);
    const own = await content.page.goto(address);
    expect(own?.status()).toBe(200);
    expect(own?.headers()['cache-control']).toContain('no-store');
    await expect(content.page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        /noindex/,
    );
    for (const page of [await newVisitor(), staffPage]) {
        const answer = await page.goto(address);
        expect(answer?.status()).toBe(404);
        await expect(page.getByText(title)).toHaveCount(0);
    }
});

test('the owner sees a draft question as visitors will see it', async ({
    content,
    newVisitor,
}) => {
    const question = ownName('Nog een vraag');
    const { id } = await content.make('questions', {
        _status: 'draft',
        question,
    });
    await content.open(`/collections/questions/${id}`);
    const { page } = content;
    await page.locator('#field-question').waitFor();
    const address = siteAddress(`/voorbeeld/nl/questions/${id}/`);
    expect((await page.goto(address))?.status()).toBe(200);
    const visitor = await newVisitor();
    expect((await visitor.goto(address))?.status()).toBe(404);
});

test('a changed menu shows in its preview only, until it is published', async ({
    content,
    newVisitor,
}) => {
    const menu = await content.find('menus', 'place', 'footer');
    const text = ownName('Nieuwe link');
    const saveDraft = (items: unknown) =>
        content.ask('PATCH', `/menus/${menu.id}?draft=true`, {
            _status: 'draft',
            items,
        });
    const before = z.array(z.unknown()).parse(menu.items);
    try {
        const saved = await saveDraft([
            ...before,
            { kind: 'own_address', text, url: '/contact/' },
        ]);
        expect(saved.status(), await saved.text()).toBe(200);
        const { page } = content;
        await page.goto(siteAddress(`/voorbeeld/nl/menus/${menu.id}/`));
        await expect(page.getByRole('link', { name: text })).toHaveCount(1);
        const visitor = await newVisitor();
        await visitor.goto(siteAddress('/'));
        await expect(visitor.getByRole('link', { name: text })).toHaveCount(0);
    } finally {
        await saveDraft(before);
    }
});

test('a dish preview with a wrong code opens nothing', async ({ page }) => {
    for (const question of [
        '',
        '?code=verzonnen',
        '?code=verzonnen&kind=dish&address=bestaat-niet',
        '?code=verzonnen&kind=page&address=over-ons',
    ]) {
        const answer = await page.request.get(`/voorbeeld/${question}`, {
            maxRedirects: 0,
        });
        expect(answer.status(), question).toBe(404);
        expect(answer.headers()['set-cookie']).toBeUndefined();
    }
});
