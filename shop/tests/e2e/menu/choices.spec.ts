import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Page, Route } from '@playwright/test';
import { z } from 'zod';

import { customers } from '../../../infra/start-data/data/customers.ts';
import { AccountPage } from '../account/account-page.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import { OrderSteps } from './order-steps.ts';
import { dishOf, dishPage } from './shop-data.ts';

const PREFERENCES = '/account/voorkeuren/';
const AGREE = /^Ja, bewaar mijn allergenen\./;

const WindowAnswer = z.looseObject({
    dish: z.looseObject({
        choiceGroups: z.array(
            z.looseObject({
                choices: z.array(z.looseObject({ id: z.string() })),
                title: z.string(),
            }),
        ),
    }),
});

async function withTwelveToppings(route: Route): Promise<void> {
    const response = await route.fetch();
    const answer = WindowAnswer.parse(await response.json());
    const choiceGroups = answer.dish.choiceGroups.map((group) =>
        group.title === 'Extra beleg'
            ? {
                  ...group,
                  choices: Array.from({ length: 12 }, (_, index) => ({
                      ...group.choices[0],
                      available: true,
                      id: `verzonnen-${index + 1}`,
                      label: `Beleg ${index + 1}`,
                  })),
              }
            : group,
    );
    await route.fulfill({
        json: { ...answer, dish: { ...answer.dish, choiceGroups } },
        response,
    });
}

async function chooseAllergens(
    page: Page,
    names: readonly string[],
): Promise<void> {
    await page.goto(PREFERENCES);
    for (const name of names) {
        await page.getByRole('checkbox', { exact: true, name }).click();
    }
}

async function saveAllergens(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Allergenen opslaan' }).click();
}

test('starts with the answer that belongs to an ingredient', async ({
    page,
}) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage('pizza-zonnewijzer'));
    await expect(steps.choice('Bodem', 'Gevulde rand')).toBeChecked();
    await steps.costs('13,72');
});

test('starts with the default answer, or else with the first one', async ({
    page,
}) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage('pizza-zonnewijzer'));
    await expect(steps.choice('Drankje erbij?', 'Nee')).toBeChecked();
    await steps.open(dishPage('rol-noorderwind'));
    await expect(steps.choice('Saus', 'Muntsaus')).toBeChecked();
});

test('the total follows a choice and the amount', async ({ page }) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage('pizza-zonnewijzer'));
    await steps.choice('Bodem', 'Dun').click();
    await steps.costs('11,37');
    await steps.choice('Extra beleg', 'Ui').click();
    await steps.costs('11,92');
    await steps.window.getByRole('button', { name: 'Verhogen' }).click();
    await steps.costs('23,84');
    await expect(steps.window.locator('[aria-live=polite]')).toContainText(
        '23,84',
    );
});

test('a group comes and goes with the answer it belongs to', async ({
    page,
}) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage('pizza-zonnewijzer'));
    await expect(steps.group('Welk drankje?')).toHaveCount(0);
    await steps.choice('Drankje erbij?', 'Ja, graag').click();
    await expect(
        steps.choice('Welk drankje?', 'Limonade Vlierwolk'),
    ).toBeChecked();
    await steps.costs('15,87');
    await steps.choice('Drankje erbij?', 'Nee').click();
    await expect(steps.group('Welk drankje?')).toHaveCount(0);
    await steps.costs('13,72');
});

test('one more than the maximum stays off and says why', async ({ page }) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage('kumpir-wolkenveld'));
    await steps.choice('Vulling', 'Rode kool').click();
    await steps.choice('Vulling', 'Gebakken ui').click();
    await expect(steps.choice('Vulling', 'Gebakken ui')).not.toBeChecked();
    await expect(steps.group('Vulling')).toContainText(
        'Je kunt hooguit 3 keuzes maken bij Vulling.',
    );
});

test('a missing answer gets the focus and nothing is lost', async ({
    page,
}) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage('kumpir-wolkenveld'));
    await steps.window.getByRole('button', { name: 'Verhogen' }).click();
    await steps.choice('Vulling', 'Mais').click();
    await steps.submit.click();
    await expect(steps.group('Vulling')).toContainText(
        'Maak minstens 2 keuzes bij Vulling.',
    );
    await expect(steps.choice('Vulling', 'Mais')).toBeFocused();
    await expect(steps.group('Vulling')).toBeInViewport();
    await expect(steps.choice('Vulling', 'Olijven')).toBeChecked();
    await steps.choice('Vulling', 'Olijven').click();
    await steps.submit.click();
    await expect(steps.group('Vulling')).toContainText(
        'Maak nog een keuze bij Vulling.',
    );
    await expect(steps.window.getByRole('spinbutton')).toHaveValue('2');
    await steps.cartHolds(0);
});

test('an optional answer goes off when it is pressed again', async ({
    page,
}) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage('pizza-zonnewijzer'));
    const yes = steps.choice('Drankje erbij?', 'Ja, graag');
    await yes.click();
    await expect(yes).toBeChecked();
    await yes.click();
    await expect(yes).not.toBeChecked();
    await yes.focus();
    await page.keyboard.press('Space');
    await expect(yes).toBeChecked();
    await page.keyboard.press('Space');
    await expect(yes).not.toBeChecked();
});

test('more than 8 choices fold, and a chosen one stays in view', async ({
    page,
}) => {
    await page.route('**/api/menu/dishes/*', withTwelveToppings);
    const steps = new OrderSteps(page);
    await steps.open(dishPage('rol-noorderwind'));
    const group = steps.group('Extra beleg');
    const shown = group.getByRole('checkbox').filter({ visible: true });
    await expect(shown).toHaveCount(8);
    await group.getByRole('button', { name: 'Toon alle 12 opties' }).click();
    await expect(shown).toHaveCount(12);
    await steps.choice('Extra beleg', 'Beleg 12').click();
    await group.getByRole('button', { name: 'Toon minder opties' }).click();
    await expect(shown).toHaveCount(9);
    await expect(steps.choice('Extra beleg', 'Beleg 12')).toBeVisible();
});

test('allergens warn after a yes and are gone after withdrawing', async ({
    context,
    messages,
    page,
}) => {
    test.slow();
    await new AccountPage(page, messages).makeAccount(
        MessageKind.SignInLinkNew,
    );
    const steps = new OrderSteps(page);
    const stale = new OrderSteps(await context.newPage());
    await stale.page.goto(dishPage('burger-tractor'));

    await chooseAllergens(page, ['Gluten', 'Melk']);
    await saveAllergens(page);
    await expect(
        page.getByText(
            'Geef eerst toestemming, anders mogen we je allergenen niet bewaren.',
        ),
    ).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('checkbox', { name: AGREE }).click();
    await saveAllergens(page);
    await expect(
        page.getByText('Je allergenen zijn opgeslagen.').first(),
    ).toBeVisible();

    await stale.orderButton().click();
    await stale.isReady();
    await stale.submit.click();
    await expect(
        stale.page
            .getByText(
                `${dishOf('burger-tractor').name} bevat allergenen die je wilt vermijden: Gluten, Melk.`,
            )
            .first(),
    ).toBeVisible();
    await stale.page.close();

    await page.goto(dishPage('burger-tractor'));
    await expect(page.getByText('Bevat gluten en melk').first()).toBeVisible();
    await expect(
        page.getByText('Je wilt dit vermijden').first(),
    ).toBeVisible();
    await expect(steps.orderButton()).toHaveCount(0);
    await page.goto('/product-category/proef-burgers/');
    await expect(
        page.getByText('Bevat je allergenen').first(),
    ).toBeAttached();

    await page.goto(PREFERENCES);
    await page.getByRole('button', { name: 'Toestemming intrekken' }).click();
    await expect(
        page
            .getByText(
                'Je allergenen zijn verwijderd. We waarschuwen je niet meer.',
            )
            .first(),
    ).toBeVisible();
    await page.goto(dishPage('burger-tractor'));
    await expect(steps.orderButton()).toBeVisible();
    await expect(page.getByText('Je wilt dit vermijden')).toHaveCount(0);
});

test('a choice to avoid is off, and a required group takes the next', async ({
    messages,
    page,
}) => {
    test.slow();
    await new AccountPage(page, messages).makeAccount(
        MessageKind.SignInLinkNew,
    );
    await chooseAllergens(page, ['Melk']);
    await page.getByRole('checkbox', { name: AGREE }).click();
    await saveAllergens(page);
    await expect(
        page.getByText('Je allergenen zijn opgeslagen.').first(),
    ).toBeVisible();
    const steps = new OrderSteps(page);
    await steps.open(dishPage('rol-noorderwind'));
    await expect(steps.choice('Saus', 'Muntsaus')).toBeDisabled();
    await expect(steps.group('Saus')).toContainText('Bevat melk');
    await expect(steps.choice('Saus', 'Pepersaus')).toBeChecked();
});

test('a moved list without consent keeps warning', async ({
    messages,
    page,
}) => {
    const noor = customers.find(({ key }) => key === 'noor');
    await new AccountPage(page, messages).signIn(
        noor?.email ?? '',
        readSetting('LOCAL_CUSTOMER_PASSWORD'),
    );
    const steps = new OrderSteps(page);
    await steps.open(dishPage('schaal-kampvuur'));
    await expect(steps.choice('Saus', 'Mosterdsaus')).toBeDisabled();
    await expect(steps.group('Saus')).toContainText('Bevat mosterd');
});

test('an unchecked dish never looks free of allergens', async ({ page }) => {
    await page.goto(dishPage('bak-driehoog'));
    await expect(
        page.getByText(
            'De allergenen van dit gerecht zijn nog niet gecontroleerd.',
        ),
    ).toBeVisible();
    await expectAccessible(page);
    await expect(page.getByText('Vraag het ons voor je bestelt.')).toBeVisible();
    await expect(
        page.getByText('geen van de 14 wettelijke allergenen'),
    ).toHaveCount(0);
    await page.goto(dishPage('schaal-kampvuur'));
    await expect(
        page.getByText('geen van de 14 wettelijke allergenen'),
    ).toBeVisible();
});

test('staff read the allergens of an ordered dish', async ({ staffPage }) => {
    const Orders = z.object({ orders: z.array(z.object({ id: z.string() })) });
    const Order = z.object({
        contact: z.object({ email: z.string().nullable() }),
        id: z.string(),
    });
    const found = await staffPage.request.get(
        '/admin/orders?fields=id&limit=100',
    );
    const orders = await Promise.all(
        Orders.parse(await found.json()).orders.map(async ({ id }) => {
            const answer = await staffPage.request.get(
                `/admin/shop/orders/${id}`,
            );
            return Order.parse(await answer.json());
        }),
    );
    const order = orders.find(
        ({ contact }) => contact.email === 'yara@example.test',
    );
    await staffPage.goto(`/app/orders/${order?.id ?? ''}`);
    await expect(staffPage.getByText(/Noten/).first()).toBeVisible();
});
