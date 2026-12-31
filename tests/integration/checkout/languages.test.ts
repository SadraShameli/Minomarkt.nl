import { Modules } from '@medusajs/framework/utils';
import { makeOnce } from '@minomarkt/medusa/src/lib/make-once';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { readPrintContent } from '@minomarkt/medusa/src/workflows/printing/print-content';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { CartAnswer, CartView } from '@minomarkt/shared/shapes/cart';
import { Menu } from '@minomarkt/shared/shapes/catalogue';
import { OrderView, PlacedOrder } from '@minomarkt/shared/shapes/order';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { WayToPay } from '@minomarkt/shared/values/order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { makeDish } from '../cart/cart-shop.ts';
import { choicesOf } from '../catalogue/catalogue.ts';
import { type StartedShop, startShop } from '../start.ts';

const DISH = 'Verzonnen soep';
const LABEL = 'Pittige saus';
const TITLE = 'Welke saus?';

const WORDS = {
    [Locale.Turkish]: { dish: 'Uydurma çorba', label: 'Acı sos', title: 'Sos' },
    [Locale.Arabic]: { dish: 'حساء', label: 'صلصة حارة', title: 'الصلصة' },
} as const;

let choiceId: string;
let dishId: string;
let groupId: string;
let hours = 12;
let shop: StartedShop;

async function send(
    language: Locale,
    path: string,
    body?: object,
): Promise<{ answer: unknown; status: number }> {
    const response = await shop.ask(`/store/shop/${path}`, {
        ...(body && { body: JSON.stringify(body), method: 'POST' }),
        headers: {
            'content-type': 'application/json',
            'x-medusa-locale': language,
            'x-visitor-ip': `203.0.113.${hours}`,
        },
    });
    return { answer: await response.json(), status: response.status };
}

async function fillCart(language: Locale): Promise<CartView & { id: string }> {
    const { answer } = await send(language, 'cart', {
        key: crypto.randomUUID(),
    });
    const { cartId } = CartAnswer.parse(answer);
    const filled = await send(language, `cart/${cartId}/dishes`, {
        choices: [{ choiceIds: [choiceId], groupId }],
        dishId,
        key: crypto.randomUUID(),
        pieces: 2,
    });
    return { ...CartView.parse(filled.answer), id: cartId };
}

async function orderIn(language: Locale) {
    const cart = await fillCart(language);
    await send(language, `cart/${cart.id}/details`, {
        details: {
            email: 'anna@example.test',
            firstName: 'Anna',
            phone: '0612345678',
        },
        key: crypto.randomUUID(),
    });
    hours += 1;
    const { answer } = await send(language, `cart/${cart.id}/place`, {
        agreedChanges: [],
        cardToken: null,
        expectedTotalCents: cart.amounts.total.netCents,
        key: crypto.randomUUID(),
        measuring: null,
        method: null,
        orderPass: null,
        origin: { detail: '', source: 'direct' },
        pickup: {
            day: addDays(dayOf(new Date()), 2),
            end: `${hours}:15`,
            start: `${hours}:00`,
        },
        pickupConfirmed: true,
        way: WayToPay.Cash,
    });
    const placed = PlacedOrder.parse(answer);
    const key = new URL(
        placed.address,
        'https://site.example.test',
    ).searchParams.get('code');
    const look = async (page = language): Promise<OrderView> => {
        const seen = await send(
            page,
            `orders/${placed.number}?key=${key ?? ''}`,
        );
        return OrderView.parse(seen.answer);
    };
    return { ...placed, key, look };
}

beforeAll(async () => {
    shop = await startShop();
    const dish = await makeDish(shop.scope, DISH, 5.5);
    const sauce = await makeDish(shop.scope, 'Verborgen saus', 0.75);
    dishId = dish.productId;
    const choices = choicesOf(shop.scope);
    const group = await choices.createChoiceGroups({
        kind: ChoiceKind.Single,
        staff_name: TITLE,
        title: TITLE,
    });
    groupId = group.id;
    const choice = await choices.createChoices({
        group_id: groupId,
        label: LABEL,
        variant_id: sauce.variantId,
    });
    choiceId = choice.id;
    await choices.createDishChoiceGroups({
        group_id: groupId,
        product_id: dishId,
    });
    await shop.scope.resolve(Modules.TRANSLATION).createTranslations(
        Object.entries(WORDS).flatMap(([locale_code, words]) => [
            {
                locale_code,
                reference: 'product',
                reference_id: dishId,
                translations: { title: words.dish },
            },
            {
                locale_code,
                reference: 'choice_group',
                reference_id: groupId,
                translations: { title: words.title },
            },
            {
                locale_code,
                reference: 'choice',
                reference_id: choiceId,
                translations: { label: words.label },
            },
        ]),
    );
});

afterAll(() => shop.stop());

const NAMES: readonly (readonly [Locale, string, string])[] = [
    [Locale.Dutch, DISH, LABEL],
    [Locale.Turkish, WORDS.tr.dish, WORDS.tr.label],
    [Locale.Arabic, WORDS.ar.dish, WORDS.ar.label],
    [Locale.Polish, DISH, LABEL],
];

describe('the names of dishes', () => {
    it.each(NAMES)('on the menu in %s', async (language, name, label) => {
        const { answer } = await send(language, 'menu');
        const dish = Menu.parse(answer).dishes.find(({ id }) => id === dishId);
        expect(dish).toMatchObject({ name, priceCents: 550 });
        expect(dish?.choiceGroups[0]?.choices[0]?.label).toBe(label);
    });

    it.each(NAMES)('in the cart in %s', async (language, name, label) => {
        const { amounts, id, lines, mark } = await fillCart(language);
        expect(lines).toMatchObject([
            { choices: [{ label }], dishId, name, totalCents: 1250 },
        ]);
        const dutch = CartView.parse(
            (await send(Locale.Dutch, `cart/${id}`)).answer,
        );
        expect(dutch.lines[0]?.name).toBe(DISH);
        expect(dutch.amounts).toEqual(amounts);
        expect(dutch.mark).toBe(mark);
    });

    it('in a refusal', async () => {
        const { id } = await fillCart(Locale.Turkish);
        const { answer } = await send(Locale.Turkish, `cart/${id}/dishes`, {
            choices: [{ choiceIds: ['choice_unknown'], groupId }],
            dishId,
            key: crypto.randomUUID(),
            pieces: 1,
        });
        expect(answer).toMatchObject({
            code: ProblemCode.ChoiceOff,
            values: { dish: { name: WORDS.tr.dish } },
        });
    });
});

describe('an order', () => {
    it.each(NAMES)(
        'placed in %s speaks the language of the page, and staff see Dutch',
        async (language, name, label) => {
            const { look, number, orderId } = await orderIn(language);
            const view = await look();
            expect(view.lines).toMatchObject([{ choices: [{ label }], name }]);
            expect(view.amounts.total.netCents).toBe(1250);
            for (const [page, shownName, shownLabel] of NAMES) {
                expect((await look(page)).lines).toMatchObject([
                    { choices: [{ label: shownLabel }], name: shownName },
                ]);
            }

            const rows = await shop.scope
                .resolve<OrdersService>(ORDERS_MODULE)
                .listOrderLineAmounts({ order_id: orderId });
            expect(rows).toMatchObject([
                { choices: [{ label: LABEL }], gross_cents: 1250, name: DISH },
            ]);

            const staff = await readOrder(shop.scope, number);
            expect(staff.lines[0]?.name).toBe(DISH);
            const printed = await readPrintContent(shop.scope, orderId);
            expect(printed?.receipt.lines).toMatchObject([
                { choices: [{ label: LABEL }], name: DISH },
            ]);
        },
    );

    it('replays a translated legacy answer without adding again', async () => {
        const { key, number, orderId } = await orderIn(Locale.Dutch);
        const { id: cartId, ...cart } = await fillCart(Locale.Turkish);
        const press = crypto.randomUUID();
        const dish = { id: dishId, name: WORDS.tr.dish };
        const skipped = [
            {
                address: null,
                name: dish.name,
                problem: { code: ProblemCode.DishOff, values: { dish } },
            },
        ];
        const cacheKey = `order-again:${orderId}:${press}`;
        await makeOnce(shop.scope, cacheKey, async () => ({
            cart,
            cartId,
            again: { added: [], separated: [], skipped },
        }));
        for (const [locale, name] of NAMES) {
            const { answer } = await send(
                locale,
                `orders/${number}/again?key=${key ?? ''}`,
                { cartId, fromLink: false, key: press },
            );
            expect(answer).toMatchObject({
                cartId,
                cart: { count: 2 },
                again: {
                    skipped: [
                        { name, problem: { values: { dish: { name } } } },
                    ],
                },
            });
        }
    });

    it('replays a reorder in the current language only once', async () => {
        const { key, number } = await orderIn(Locale.Dutch);
        const path = `orders/${number}/again?key=${key ?? ''}`;
        const input = {
            cartId: null,
            fromLink: true,
            key: crypto.randomUUID().padEnd(200, 'a'),
        };
        const first = await send(Locale.Dutch, path, input);
        const second = await send(Locale.Turkish, path, input);
        const original = CartAnswer.parse(first.answer);
        const replay = CartAnswer.parse(second.answer);
        expect(replay.cartId).toBe(original.cartId);
        expect(original.cart.lines[0]?.name).toBe(DISH);
        expect(replay.cart.lines).toMatchObject([
            {
                choices: [{ label: WORDS.tr.label }],
                name: WORDS.tr.dish,
                pieces: 2,
            },
        ]);
    });

    it('keeps its words when a translation changes later', async () => {
        const { look } = await orderIn(Locale.Turkish);
        const translations = shop.scope.resolve(Modules.TRANSLATION);
        const [title] = await translations.listTranslations({
            locale_code: Locale.Turkish,
            reference_id: dishId,
        });
        await translations.updateTranslations({
            id: title?.id ?? '',
            translations: { title: 'Başka bir ad' },
        });
        expect((await look()).lines[0]?.name).toBe(WORDS.tr.dish);
        expect((await look(Locale.Dutch)).lines[0]?.name).toBe(DISH);
    });
});
