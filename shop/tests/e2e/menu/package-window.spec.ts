import type { Page, Route } from '@playwright/test';
import { z } from 'zod';

import { expectAccessible } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import { OrderSteps } from './order-steps.ts';
import { dishOf, packageOf, packagePage } from './shop-data.ts';

const ONE_PACKAGE = 1;

const WindowAnswer = z.looseObject({
    dishes: z.array(
        z.looseObject({
            choiceGroups: z.array(
                z.looseObject({
                    choices: z.array(z.looseObject({})),
                    title: z.string(),
                }),
            ),
        }),
    ),
});

async function withoutStartAnswer(route: Route): Promise<void> {
    const response = await route.fetch();
    const answer = WindowAnswer.parse(await response.json());
    const dishes = answer.dishes.map((dish) => ({
        ...dish,
        choiceGroups: dish.choiceGroups.map((group) =>
            group.title === 'Bodem'
                ? {
                      ...group,
                      choices: group.choices.map((choice) => ({
                          ...choice,
                          ingredientId: null,
                          startAnswer: false,
                      })),
                      kind: 'multiple',
                  }
                : group,
        ),
    }));
    await route.fulfill({ json: { ...answer, dishes }, response });
}

function stepButton(page: Page, name: string) {
    return new OrderSteps(page).window.getByRole('button', { name });
}

test('goes dish by dish and adds everything as one', async ({ page }) => {
    const steps = new OrderSteps(page);
    const [sun, compass] = [
        dishOf('pizza-zonnewijzer'),
        dishOf('pizza-kompas'),
    ];
    await steps.open(packagePage('gezin'));
    await expect(steps.submit).toContainText('Volgende');
    await expect(stepButton(page, sun.name)).toHaveAttribute(
        'aria-current',
        'step',
    );
    await steps.costs('38,20');
    await steps.scrollsNotSideways();
    await expectAccessible(page);
    await steps.submit.click();
    await expect(stepButton(page, compass.name)).toHaveAttribute(
        'aria-current',
        'step',
    );
    await expect(stepButton(page, sun.name)).toContainText('klaar');
    await expect(
        steps.window.getByRole('heading', { level: 3, name: compass.name }),
    ).toBeFocused();
    await steps.scrollsNotSideways();
    await expect(steps.submit).toContainText('Bestellen');
    await steps.submitAgain();
    await steps.isGone();
    await steps.cartHolds(ONE_PACKAGE);
});

test('keeps every choice when going back', async ({ page }) => {
    const steps = new OrderSteps(page);
    await steps.open(packagePage('gezin'));
    const back = steps.window.getByRole('button', { name: 'Terug' });
    await expect(back).toHaveCount(0);
    await steps.choice('Bodem', 'Dun').click();
    await steps.costs('35,85');
    await steps.submit.click();
    await expect(back).toBeVisible();
    await back.click();
    await expect(steps.choice('Bodem', 'Dun')).toBeChecked();
    await steps.costs('35,85');
    await expect(back).toHaveCount(0);
});

test('a jump over an unfinished dish goes back to it', async ({ page }) => {
    await page.route('**/api/menu/packages/*', withoutStartAnswer);
    const steps = new OrderSteps(page);
    await steps.open(packagePage('gezin'));
    await stepButton(page, dishOf('pizza-kompas').name).click();
    await expect(
        stepButton(page, dishOf('pizza-zonnewijzer').name),
    ).toHaveAttribute('aria-current', 'step');
    await expect(steps.group('Bodem')).toContainText(
        'Maak nog een keuze bij Bodem.',
    );
});

test('a package without required choices goes straight into the cart', async ({
    page,
}) => {
    const steps = new OrderSteps(page);
    await page.goto(packagePage('duo'));
    await expect(steps.orderButton()).toContainText(
        /Hele pakket in winkelmandje|In winkelmandje/,
    );
    await steps.orderButton().click();
    await steps.cartHolds(ONE_PACKAGE);
    await steps.isGone();
});

test('a package with a dish that is off is refused by name', async ({
    page,
}) => {
    const steps = new OrderSteps(page);
    await page.goto(packagePage('niet-te-bestellen'));
    await expect(page.getByText('Uitverkocht').first()).toBeVisible();
    await steps.orderButton().click();
    await expect(
        page
            .getByText(`${dishOf('bak-groentedek').name} is niet`, {
                exact: false,
            })
            .first(),
    ).toBeVisible();
    await steps.cartHolds(0);
});

test('the page names allergens and amounts before ordering', async ({
    page,
}) => {
    await page.goto(packagePage('duo'));
    const contents = page
        .getByRole('listitem')
        .filter({ has: page.getByRole('heading', { level: 3 }) });
    await expect(
        contents.filter({ hasText: dishOf('burger-tractor').name }),
    ).toContainText('Allergenen: Gluten, Melk, Sesamzaad');
    const receipt = page.getByRole('complementary', {
        name: 'Prijsoverzicht',
    });
    await expect(receipt).toContainText('22,72');
    await expect(receipt).toContainText('2,84');
    await expect(receipt).toContainText('19,88');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        packageOf('duo').name,
    );
});

test('is ordered with the keys only', async ({ page }) => {
    const steps = new OrderSteps(page);
    await page.goto(packagePage('lunch'));
    await steps.orderButton().focus();
    await page.keyboard.press('Enter');
    await steps.isReady();
    await steps.choice('Saus', 'Muntsaus').focus();
    await page.keyboard.press('ArrowDown');
    await expect(steps.choice('Saus', 'Pepersaus')).toBeChecked();
    await steps.submit.focus();
    await page.keyboard.press('Enter');
    await steps.isGone();
    await steps.cartHolds(ONE_PACKAGE);
});
