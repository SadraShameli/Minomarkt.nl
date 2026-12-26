import { expect, type Locator, type Page, test } from '@playwright/test';

const PARTS_PAGE = '/onderdelen/';

function partsOf(page: Page) {
    const list = page.getByRole('group', { exact: true, name: 'Artikelen' });
    return {
        choice: (name: string): Locator =>
            list
                .getByRole('group', { name: 'Soort' })
                .getByRole('link', { exact: true, name }),
        count: list.getByRole('status'),
        field: list.getByRole('searchbox'),
        list,
        page: (number: number): Locator =>
            list.getByRole('link', { exact: true, name: `Pagina ${number}` }),
    };
}

test.beforeEach(async ({ page }) => {
    await page.goto(PARTS_PAGE);
});

test('typing searches by itself, and the cross keeps the focus', async ({
    page,
}) => {
    const { count, field, list } = partsOf(page);
    await field.pressSequentially('kapsalon');
    await expect(count).toHaveText(/^16.artikelen$/);
    await expect(page).toHaveURL(/\?zoek=kapsalon$/);
    await list.getByRole('button', { name: 'Zoekterm wissen' }).click();
    await expect(field).toHaveValue('');
    await expect(field).toBeFocused();
    await expect(count).toHaveText(/^48.artikelen$/);
});

test('Enter searches at once', async ({ page }) => {
    const { count, field } = partsOf(page);
    await field.fill('pizza');
    await field.press('Enter');
    await expect(count).toHaveText(/^16.artikelen$/);
});

test('one word is one step back', async ({ page }) => {
    const { count, field } = partsOf(page);
    await field.fill('piz');
    await expect(page).toHaveURL(/zoek=piz$/);
    await field.fill('pizza');
    await expect(page).toHaveURL(/zoek=pizza$/);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${PARTS_PAGE}$`));
    await expect(field).toHaveValue('');
    await expect(count).toHaveText(/^48.artikelen$/);
});

test('back and forward bring back word, choice and page', async ({ page }) => {
    const parts = partsOf(page);
    await parts.choice('Tips').click();
    await expect(parts.count).toHaveText(/^10.artikelen$/);
    await parts.page(2).click();
    await expect(page).toHaveURL(/soort=Tips&pagina=2$/);
    await page.goBack();
    await expect(parts.page(1)).toHaveAttribute('aria-current', 'page');
    await expect(parts.choice('Tips')).toHaveAttribute('aria-current', 'true');
    await page.goBack();
    await expect(parts.choice('Alles')).toHaveAttribute(
        'aria-current',
        'true',
    );
    await page.goForward();
    await expect(parts.choice('Tips')).toHaveAttribute('aria-current', 'true');
});

test('a choice moves at once, before the answer', async ({ page }) => {
    const { choice, count } = partsOf(page);
    let answer = () => {};
    const waits = new Promise<void>((resolve) => {
        answer = resolve;
    });
    await page.route(/soort=Tips/, async (route) => {
        await waits;
        await route.continue();
    });
    await choice('Tips').click();
    await expect(choice('Tips')).toHaveAttribute('aria-current', 'true');
    await expect(count).toHaveAttribute('aria-busy', 'true');
    await expect(count).toHaveText(/^48.artikelen$/);
    answer();
    await expect(count).toHaveText(/^10.artikelen$/);
});

test('without internet the old list stays, with a message', async ({
    context,
    page,
}) => {
    const { choice, count, list } = partsOf(page);
    await context.setOffline(true);
    await choice('Tips').click();
    const message = page.getByText(
        'Er is geen internet. Probeer het zo nog eens.',
    );
    await expect(message.first()).toBeVisible();
    await expect(count).toHaveText(/^48.artikelen$/);
    await expect(choice('Alles')).toHaveAttribute('aria-current', 'true');
    await expect(list.getByText(/^Artikel 1 over/)).toBeVisible();
    await context.setOffline(false);
    await choice('Tips').click();
    await expect(count).toHaveText(/^10.artikelen$/);
    await expect(message).toHaveCount(0);
});

test('a list that the shop cannot read keeps the old one', async ({
    page,
}) => {
    const { choice, count } = partsOf(page);
    await choice('Tips').click();
    await expect(count).toHaveText(/^10.artikelen$/);
    await choice('Kapot').click();
    await expect(
        page.getByText(/^De lijst kon niet worden geladen\./).first(),
    ).toBeVisible();
    await expect(count).toHaveText(/^10.artikelen$/);
    await expect(choice('Tips')).toHaveAttribute('aria-current', 'true');
    await expect(page).toHaveURL(/\?soort=Tips$/);
});

test('a list that takes too long goes back, and still comes', async ({
    page,
}) => {
    const { choice, count } = partsOf(page);
    let answer = () => {};
    const waits = new Promise<void>((resolve) => {
        answer = resolve;
    });
    await page.route(/soort=Tips/, async (route) => {
        await waits;
        await route.continue();
    });
    await choice('Tips').click();
    await expect(page.getByText(/^Dit duurt te lang\./).first()).toBeVisible({
        timeout: 25_000,
    });
    await expect(choice('Alles')).toHaveAttribute('aria-current', 'true');
    answer();
    await expect(count).toHaveText(/^10.artikelen$/);
    await expect(choice('Tips')).toHaveAttribute('aria-current', 'true');
});

test('a chosen button that is cut off scrolls into the row', async ({
    isMobile,
    page,
}) => {
    test.skip(!isMobile, 'All buttons fit on a computer');
    const { choice } = partsOf(page);
    await choice('Oven').focus();
    await choice('Oven').press('Enter');
    await expect(choice('Oven')).toBeInViewport({ ratio: 1 });
});

test('another page starts at the top with the focus on a result', async ({
    page,
}) => {
    const parts = partsOf(page);
    await parts.page(2).click();
    await expect(parts.page(2)).toHaveAttribute('aria-current', 'page');
    await expect(
        parts.list.getByRole('link', { name: /^Artikel 5 over/ }),
    ).toBeFocused();
    await expect(parts.field).toBeInViewport();
});

test('a late answer never replaces a newer one', async ({ page }) => {
    const { choice, count } = partsOf(page);
    await page.route(/soort=Tips/, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await route.continue().catch(() => undefined);
    });
    await choice('Tips').click();
    await choice('Alles').click();
    await expect(count).toHaveText(/^48.artikelen$/);
    await page.waitForTimeout(2000);
    await expect(choice('Alles')).toHaveAttribute('aria-current', 'true');
    await expect(count).toHaveText(/^48.artikelen$/);
});

test('a choice that gives nothing cannot be chosen', async ({ page }) => {
    const { choice } = partsOf(page);
    await expect(choice('Winkel')).toHaveAttribute('aria-disabled', 'true');
    await expect(choice('Winkel')).not.toHaveAttribute('href');
});

test('nothing found offers a way back', async ({ page }) => {
    const { count, field, list } = partsOf(page);
    await field.fill('ananas');
    await expect(
        list.getByRole('heading', { name: 'Geen artikelen gevonden' }),
    ).toBeVisible();
    await list.getByRole('link', { name: 'Wis filters' }).last().click();
    await expect(count).toHaveText(/^48.artikelen$/);
    await expect(field).toHaveValue('');
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('the form and the links work', async ({ page }) => {
        const parts = partsOf(page);
        await parts.field.fill('pizza');
        await parts.field.press('Enter');
        await expect(page).toHaveURL(/zoek=pizza/);
        await expect(parts.count).toHaveText(/^16.artikelen$/);
        await parts.choice('Tips').click();
        await expect(page).toHaveURL(/zoek=pizza&soort=Tips$/);
    });
});
