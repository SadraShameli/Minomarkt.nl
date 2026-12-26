import { siteAddress } from '../pages/content.ts';
import { expect, ownName, test } from './content-test.ts';

test('the owner sees a draft next to the form', async ({ content }) => {
    const title = ownName('In de maak');
    const { id } = await content.make('pages', { _status: 'draft', title });
    await content.open(`/collections/pages/${id}`);
    const { page } = content;
    await page.locator('#live-preview-toggler').click();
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
    const address = siteAddress(`/voorbeeld/pages/${id}/`);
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
