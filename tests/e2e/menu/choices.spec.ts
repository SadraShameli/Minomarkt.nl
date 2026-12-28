import { amountText } from '@minomarkt/shared/amounts';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { AccountPage } from '../account/account-page.ts';
import { keepAllergensWithoutConsent } from '../account/customer-rows.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { allergensOf } from '../fixtures/found-menu.ts';
import { searchPage } from './catalogue-steps.ts';
import { OrderSteps } from './order-steps.ts';
import { CENTS, expect, test } from './own-menu.ts';
import { dishPage } from './shop-data.ts';

const PREFERENCES = '/account/voorkeuren/';

const WindowAnswer = z.looseObject({
    dish: z.looseObject({
        choiceGroups: z.array(
            z.looseObject({
                choices: z.array(z.looseObject({ id: z.string() })),
                id: z.string(),
                title: z.string(),
            }),
        ),
    }),
});

function euros(cents: number): string {
    return amountText(cents).slice(1);
}

function contains({ name }: { readonly name: string }): string {
    return `Bevat ${name.toLowerCase()}`;
}

const NowAnswer = z.looseObject({
    dishes: z.array(
        z.looseObject({
            choiceGroups: z.array(
                z.looseObject({
                    choices: z.array(z.looseObject({ id: z.string() })),
                    id: z.string(),
                }),
            ),
        }),
    ),
});

function twelve(choices: readonly object[]) {
    return Array.from({ length: 12 }, (_, index) => ({
        ...choices[0],
        available: true,
        id: `verzonnen-${index + 1}`,
        label: `Beleg ${index + 1}`,
    }));
}

async function giveTwelveToppings(
    page: Page,
    { address }: { readonly address: string },
): Promise<void> {
    const real = await page.request.get(`/api/menu/dishes/${address}`);
    const { dish: own } = WindowAnswer.parse(await real.json());
    const toppings = own.choiceGroups.find(
        ({ title }) => title === 'Extra beleg',
    )?.id;
    await page.route('**/api/menu/dishes/*', async (route) => {
        const response = await route.fetch();
        const answer = WindowAnswer.parse(await response.json());
        const choiceGroups = answer.dish.choiceGroups.map((group) =>
            group.id === toppings
                ? { ...group, choices: twelve(group.choices) }
                : group,
        );
        await route.fulfill({
            json: { ...answer, dish: { ...answer.dish, choiceGroups } },
            response,
        });
    });
    await page.route('**/api/menu/now?ids=*', async (route) => {
        const response = await route.fetch();
        const answer = NowAnswer.parse(await response.json());
        await route.fulfill({
            json: {
                ...answer,
                dishes: answer.dishes.map((dish) => ({
                    ...dish,
                    choiceGroups: dish.choiceGroups.map((group) =>
                        group.id === toppings
                            ? { ...group, choices: twelve(group.choices) }
                            : group,
                    ),
                })),
            },
            response,
        });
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
    own,
    page,
}) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage(own.pizza));
    await expect(steps.choice('Bodem', 'Gevulde rand')).toBeChecked();
    await steps.costs(euros(CENTS.Pizza + CENTS.Filled));
});

test('starts with the default answer, or else with the first one', async ({
    own,
    page,
}) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage(own.pizza));
    await expect(steps.choice('Drankje erbij?', 'Nee')).toBeChecked();
    await steps.open(dishPage(own.roll));
    await expect(steps.choice('Saus', 'Muntsaus')).toBeChecked();
});

test('the total follows a choice and the amount', async ({ own, page }) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage(own.pizza));
    await steps.choice('Bodem', 'Dun').click();
    await steps.costs(euros(CENTS.Pizza));
    await steps.choice('Extra beleg', 'Ui').click();
    await steps.costs(euros(CENTS.Pizza + CENTS.Onion));
    await steps.window.getByRole('button', { name: 'Verhogen' }).click();
    const two = euros(2 * (CENTS.Pizza + CENTS.Onion));
    await steps.costs(two);
    await expect(steps.window.locator('[aria-live=polite]')).toContainText(two);
});

test('a group comes and goes with the answer it belongs to', async ({
    own,
    page,
}) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage(own.pizza));
    await expect(steps.group('Welk drankje?')).toHaveCount(0);
    await steps.choice('Drankje erbij?', 'Ja, graag').click();
    await expect(steps.choice('Welk drankje?', 'Limonade')).toBeChecked();
    await steps.costs(euros(CENTS.Pizza + CENTS.Filled + CENTS.Drink));
    await steps.choice('Drankje erbij?', 'Nee').click();
    await expect(steps.group('Welk drankje?')).toHaveCount(0);
    await steps.costs(euros(CENTS.Pizza + CENTS.Filled));
});

test('one more than the maximum stays off and says why', async ({
    own,
    page,
}) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage(own.potato));
    await steps.choice('Vulling', 'Rode kool').click();
    await steps.choice('Vulling', 'Gebakken ui').click();
    await expect(steps.choice('Vulling', 'Gebakken ui')).not.toBeChecked();
    await expect(steps.group('Vulling')).toContainText(
        'Je kunt hooguit 3 keuzes maken bij Vulling.',
    );
});

test('a missing answer gets the focus and nothing is lost', async ({
    own,
    page,
}) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage(own.potato));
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
    own,
    page,
}) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage(own.pizza));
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
    own,
    page,
}) => {
    await giveTwelveToppings(page, own.roll);
    const steps = new OrderSteps(page);
    await steps.open(dishPage(own.roll));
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
    menu,
    messages,
    own,
    page,
}) => {
    test.slow();
    await new AccountPage(page, messages).makeAccount(
        MessageKind.SignInLinkNew,
    );
    const steps = new OrderSteps(page);
    const stale = new OrderSteps(await context.newPage());
    await stale.page.goto(dishPage(own.roll));
    const { gluten, milk, roll } = own;
    const listed = await menu.dishWithAllergens();

    await chooseAllergens(page, [
        gluten.name,
        milk.name,
        ...allergensOf(listed)
            .slice(0, 1)
            .map(({ name }) => name),
    ]);
    await expectAccessible(page);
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
                `${roll.name} bevat allergenen die je wilt vermijden: ${gluten.name}, ${milk.name}.`,
            )
            .first(),
    ).toBeVisible();
    await stale.page.close();

    await page.goto(dishPage(roll));
    await expect(
        page
            .getByText(`${contains(gluten)} en ${milk.name.toLowerCase()}`)
            .first(),
    ).toBeVisible();
    await expect(page.getByText('Je wilt dit vermijden').first()).toBeVisible();
    await expect(steps.orderButton()).toHaveCount(0);
    await page.goto(searchPage(listed));
    await expect(page.getByText('Bevat je allergenen').first()).toBeAttached();

    await page.goto(PREFERENCES);
    await page.getByRole('button', { name: 'Toestemming intrekken' }).click();
    await expect(
        page
            .getByText(
                'Je allergenen zijn verwijderd. We waarschuwen je niet meer.',
            )
            .first(),
    ).toBeVisible();
    await page.goto(dishPage(roll));
    await expect(steps.orderButton()).toBeVisible();
    await expect(page.getByText('Je wilt dit vermijden')).toHaveCount(0);
});

test('a choice to avoid is off, and a required group takes the next', async ({
    messages,
    own,
    page,
}) => {
    test.slow();
    await new AccountPage(page, messages).makeAccount(
        MessageKind.SignInLinkNew,
    );
    await chooseAllergens(page, [own.milk.name]);
    await saveAllergens(page);
    await expect(
        page.getByText('Je allergenen zijn opgeslagen.').first(),
    ).toBeVisible();
    const steps = new OrderSteps(page);
    await steps.open(dishPage(own.mildRoll));
    await expect(steps.choice('Saus', 'Muntsaus')).toBeDisabled();
    await expect(steps.group('Saus')).toContainText(contains(own.milk));
    await expect(steps.choice('Saus', 'Pepersaus')).toBeChecked();
});

test('a moved list without consent keeps warning', async ({
    messages,
    own,
    page,
}) => {
    test.slow();
    const email = await new AccountPage(page, messages).makeAccount(
        MessageKind.SignInLinkNew,
    );
    await keepAllergensWithoutConsent(email, [own.milk.id]);
    const steps = new OrderSteps(page);
    await steps.open(dishPage(own.mildRoll));
    await expect(steps.choice('Saus', 'Muntsaus')).toBeDisabled();
    await expect(steps.group('Saus')).toContainText(contains(own.milk));
});
