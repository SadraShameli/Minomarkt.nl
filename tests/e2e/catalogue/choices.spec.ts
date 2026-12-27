import { TermKind } from '@minomarkt/shared/values/catalogue';
import { FlowTag } from '@minomarkt/tests/flows';
import type { Page } from '@playwright/test';

import { CheckoutPage } from '../checkout/checkout-page.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import {
    type CataloguePage,
    changeWholeShop,
    expect,
    type OwnGroup,
    ownName,
    sitePage,
    test,
} from '../pages/catalogue.ts';

const FORM = 'Gegevens en keuzes';
const OF_DISH = 'Keuzes';
const SMOKE = 'Rooksaus';
const HERBS = 'Kruidensaus';
const SAUCES = [{ label: SMOKE, priceCents: 50 }, { label: HERBS }];

changeWholeShop();

async function openAnswers(owner: CataloguePage, { staffName }: OwnGroup) {
    const form = owner.form(OF_DISH);
    await form
        .getByRole('button', { name: `Antwoorden van ${staffName}` })
        .click();
    return {
        answer: (label: string) =>
            form.getByRole('group', { exact: true, name: label }),
        form,
    };
}

async function orderWithChoice(
    page: Page,
    address: string,
    group: string,
): Promise<void> {
    const steps = new OrderSteps(page);
    await steps.open(address);
    await steps.choice(group, SMOKE).check();
    await steps.submit.click();
    await steps.isGone();
    await steps.cartHolds(1);
    const checkout = new CheckoutPage(page);
    await checkout.open();
    await checkout.fill();
    await checkout.place();
}

test('the owner makes a group with choices', async ({ make, owner }) => {
    const { page } = owner;
    const staffName = ownName('Verzonnen dips');
    await owner.open('/keuzes');
    await page.getByRole('link', { name: 'Keuzegroep toevoegen' }).click();
    const form = owner.form(FORM);
    await owner.field(form, 'Naam voor jezelf').fill(staffName);
    await owner.save(form);
    await expect(owner.says(/^Controleer nog: /)).toBeVisible();
    await expect(owner.field(form, 'Naam voor jezelf')).toHaveValue(staffName);

    await owner.field(form, 'Naam').fill('Dip');
    await form.getByRole('button', { name: 'Keuze toevoegen' }).click();
    await owner.field(form, 'Naam van de keuze').fill('Mosterddip');
    await owner.field(form, 'Toeslag').fill('0.75');
    await expectAccessible(page, { within: 'main' });
    await owner.save(form);
    await page.waitForURL(/\/keuzes\/(?!nieuw)/);
    const id = new URL(page.url()).pathname.split('/').at(-1) ?? '';
    make.keep(`/admin/shop/choice-groups/${id}`);
    await owner.open('/keuzes');
    await expect(
        page.getByRole('row').filter({ hasText: staffName }),
    ).toContainText('Mosterddip');
    expect((await make.readGroup(id)).choices).toEqual([
        expect.objectContaining({ label: 'Mosterddip', price_cents: 75 }),
    ]);
});

test('scenario 17: groups that wait on each other are refused', async ({
    make,
    owner,
}) => {
    const first = await make.group({ choices: SAUCES });
    const second = await make.group({
        choices: [{ label: 'Mild' }, { label: 'Scherp' }],
        shownWhen: {
            choice_ids: first.choices.slice(0, 1).map(({ id }) => id),
            group_id: first.id,
        },
    });
    await owner.open(`/keuzes/${first.id}`);
    const form = owner.form(FORM);
    await owner.choose(form, 'Alleen tonen als', second.staffName);
    await owner.find(form, 'Een van deze keuzes is gemaakt', 'Mild');
    await owner.page.keyboard.press('Escape');
    await owner.save(form);
    const refusal = owner.says(/^Deze keuzegroepen wachten op elkaar: /);
    await expect(refusal).toContainText(first.staffName);
    await expect(refusal).toContainText(second.staffName);
    expect((await make.readGroup(first.id)).shown_when).toBeNull();
});

test('scenario 18: the answer that belongs to an ingredient starts as chosen', async ({
    make,
    onSite,
    owner,
}) => {
    const ingredient = await make.term(TermKind.Ingredient);
    const group = await make.group({
        choices: [
            { label: SMOKE },
            { ingredientId: ingredient.id, label: HERBS },
        ],
    });
    const dish = await make.dish({ change: { term_ids: [ingredient.id] } });
    await make.useGroups(dish, [group]);
    await owner.openDish(dish);
    const { form } = await openAnswers(owner, group);
    const answers = form.getByRole('listitem');
    await expect(answers.filter({ hasText: HERBS }).last()).toContainText(
        'Vooraf gekozen',
    );
    await expect(answers.filter({ hasText: SMOKE }).last()).not.toContainText(
        'Vooraf gekozen',
    );
    const visitor = await onSite(sitePage(dish));
    await visitor.offers(group.title, HERBS, true);
    await expect(visitor.steps.choice(group.title, HERBS)).toBeChecked();
});

test(
    'scenarios 4, 19 and 21: an own name, price and stock count for one dish',
    { tag: FlowTag.EverydayChanges },
    async ({ make, onSite, owner }) => {
        const group = await make.group({
            choices: [
                ...SAUCES,
                { label: 'Bietensaus' },
                { label: 'Vijgensaus' },
            ],
        });
        const dish = await make.dish();
        const other = await make.dish();
        for (const one of [dish, other]) {
            await make.useGroups(one, [group]);
        }
        await owner.openDish(dish);
        const { answer, form } = await openAnswers(owner, group);
        await owner.field(answer(SMOKE), 'Eigen naam').fill('Beukenhoutsaus');
        await owner.field(answer(SMOKE), 'Eigen toeslag').fill('0.80');
        await owner.choose(
            answer('Bietensaus'),
            'Beschikbaar',
            'Uit bij dit gerecht',
        );
        await owner.field(answer('Vijgensaus'), 'Eigen voorraad').fill('0');
        await owner.save(form);
        await owner.isSaved(form);

        const visitor = await onSite(sitePage(dish));
        await visitor.offers(group.title, 'Beukenhoutsaus', true);
        await expect(visitor.steps.group(group.title)).toContainText('0,80');
        await visitor.offers(group.title, HERBS, true);
        await visitor.offers(group.title, 'Bietensaus', false);
        await visitor.offers(group.title, 'Vijgensaus', false);
        const elsewhere = await onSite(sitePage(other));
        for (const label of [SMOKE, HERBS, 'Bietensaus', 'Vijgensaus']) {
            await elsewhere.offers(group.title, label, true);
        }
        await expect(elsewhere.steps.group(group.title)).toContainText('0,50');

        await owner.openDish(dish);
        const again = await openAnswers(owner, group);
        await owner.field(again.answer(SMOKE), 'Eigen naam').fill('');
        await owner.save(again.form);
        await owner.isSaved(again.form);
        await visitor.offers(group.title, SMOKE, true);
    },
);

test('scenario 20: a group that a dish still uses is not deleted', async ({
    make,
    owner,
}) => {
    const { page } = owner;
    const group = await make.group({ choices: SAUCES });
    const dish = await make.dish();
    await make.useGroups(dish, [group]);
    await owner.open(`/keuzes/${group.id}`);
    await page.getByRole('button', { name: 'Keuzegroep verwijderen' }).click();
    await expect(owner.question()).toContainText(group.staffName);
    await owner.answer('Keuzegroep verwijderen');
    await expect(
        owner.says(`Dit wordt nog gebruikt door ${dish.name}.`),
    ).toBeVisible();
    await expect(
        page.getByRole('link', { exact: true, name: dish.name }),
    ).toBeVisible();

    await make.useGroups(dish, []);
    await page.getByRole('button', { name: 'Keuzegroep verwijderen' }).click();
    await owner.answer('Keuzegroep verwijderen');
    await page.waitForURL(/\/keuzes$/);
    await expect(page.getByText(group.staffName)).toHaveCount(0);
});

test(
    'scenario 30: an order holds the stock of its choice',
    {
        annotation: {
            description:
                '30, a hold that is wrong: tests/integration/catalogue/check-choice-stock.test.ts',
            type: 'scenario in an integration test',
        },
    },
    async ({ make, onSite, page }) => {
        const group = await make.group({
            choices: [{ label: SMOKE, stock: 5 }, { label: HERBS }],
        });
        const dish = await make.dish();
        await make.useGroups(dish, [group]);
        const visitor = await onSite(sitePage(dish));
        await visitor.offers(group.title, SMOKE, true);
        await orderWithChoice(page, sitePage(dish), group.title);
        await expect
            .poll(async () => {
                const { choices } = await make.readGroup(group.id);
                return choices.map(({ held }) => held);
            })
            .toEqual([1, 0]);
    },
);
