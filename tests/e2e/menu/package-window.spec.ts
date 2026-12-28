import { amountText } from '@minomarkt/shared/amounts';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import type { Page, Route } from '@playwright/test';
import { z } from 'zod';

import { expectAccessible } from '../fixtures/accessibility.ts';
import { OrderSteps } from './order-steps.ts';
import { CENTS, expect, test } from './own-menu.ts';
import { LONGEST_CACHE_MS, packagePage } from './shop-data.ts';

const LOOK_AGAIN_MS = 3000;
const ONE_PACKAGE = 1;
const THIN_CENTS = CENTS.Pizza + CENTS.Other - CENTS.Discount;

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

test('goes dish by dish and adds everything as one', async ({ own, page }) => {
    await page.clock.install();
    const steps = new OrderSteps(page);
    const { otherPizza: compass, pair, pizza: sun } = own;
    await steps.open(packagePage(pair));
    await expect(steps.submit).toContainText('Volgende');
    await expect(stepButton(page, sun.name)).toHaveAttribute(
        'aria-current',
        'step',
    );
    await steps.costs(amountText(THIN_CENTS + CENTS.Filled).slice(1));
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

test('keeps every choice when going back', async ({ own, page }) => {
    const steps = new OrderSteps(page);
    await steps.open(packagePage(own.pair));
    const back = steps.window.getByRole('button', { name: 'Terug' });
    await expect(back).toHaveCount(0);
    await steps.choice('Bodem', 'Dun').click();
    await steps.costs(amountText(THIN_CENTS).slice(1));
    await steps.submit.click();
    await expect(back).toBeVisible();
    await back.click();
    await expect(steps.choice('Bodem', 'Dun')).toBeChecked();
    await steps.costs(amountText(THIN_CENTS).slice(1));
    await expect(back).toHaveCount(0);
});

test('a jump over an unfinished dish goes back to it', async ({
    own,
    page,
}) => {
    await page.route('**/api/menu/packages/*', withoutStartAnswer);
    const steps = new OrderSteps(page);
    await steps.open(packagePage(own.pair));
    await stepButton(page, own.otherPizza.name).click();
    await expect(stepButton(page, own.pizza.name)).toHaveAttribute(
        'aria-current',
        'step',
    );
    await expect(steps.group('Bodem')).toContainText(
        'Maak nog een keuze bij Bodem.',
    );
});

test('a package without required choices goes straight into the cart', async ({
    menu,
    page,
}) => {
    const steps = new OrderSteps(page);
    await page.goto(packagePage(await menu.package()));
    await expect(steps.orderButton()).toContainText(
        /Hele pakket in winkelmandje|In winkelmandje/,
    );
    await steps.orderButton().click();
    await steps.cartHolds(ONE_PACKAGE);
    await steps.isGone();
});

test('a package with a dish that is off is refused by name', async ({
    make,
    own,
    page,
}) => {
    test.setTimeout(3 * LONGEST_CACHE_MS);
    const steps = new OrderSteps(page);
    const dish = await make.dish();
    const pack = await make.package(
        [
            { amount: 1, dish },
            { amount: 1, dish: own.plain },
        ],
        { rule: PriceRule.Sum },
    );
    await make.do('/admin/shop/availability', {
        id: dish.id,
        seen: 'on',
        wanted: 'off',
    });
    await expect(async () => {
        await page.goto(packagePage(pack));
        await expect(page.getByText('Uitverkocht').first()).toBeVisible({
            timeout: LOOK_AGAIN_MS,
        });
    }).toPass({ timeout: LONGEST_CACHE_MS });
    await steps.orderButton().click();
    await expect(
        page.getByText(`${dish.name} is niet`, { exact: false }).first(),
    ).toBeVisible();
    await steps.cartHolds(0);
});

test('the page names allergens and amounts before ordering', async ({
    own,
    page,
}) => {
    const { gluten, milk, plain, roll, rollWithPlain } = own;
    const cents = (roll.priceCents ?? 0) + (plain.priceCents ?? 0);
    await page.goto(packagePage(rollWithPlain));
    const contents = page
        .getByRole('listitem')
        .filter({ has: page.getByRole('heading', { level: 3 }) });
    await expect(contents.filter({ hasText: roll.name })).toContainText(
        `Allergenen: ${gluten.name}, ${milk.name}`,
    );
    const receipt = page.getByRole('complementary', {
        name: 'Prijsoverzicht',
    });
    for (const amount of [cents, CENTS.Discount, cents - CENTS.Discount]) {
        await expect(receipt).toContainText(amountText(amount).slice(1));
    }
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        rollWithPlain.name,
    );
});

test('is ordered with the keys only', async ({ own, page }) => {
    const steps = new OrderSteps(page);
    await page.goto(packagePage(own.rollWithPlain));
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
