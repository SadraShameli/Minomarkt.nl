import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import {
    Availability,
    choiceGroups,
} from '@minomarkt/infra/start-data/data/choices';
import { coupons } from '@minomarkt/infra/start-data/data/coupons';
import { customers, staff } from '@minomarkt/infra/start-data/data/customers';
import {
    categories,
    dishes,
    offers,
    PublishState,
    tags,
} from '@minomarkt/infra/start-data/data/dishes';
import { orders, PaymentAnswer } from '@minomarkt/infra/start-data/data/orders';
import { packages } from '@minomarkt/infra/start-data/data/packages';
import * as content from '@minomarkt/infra/start-data/data/pages';
import { photoFolders, photos } from '@minomarkt/infra/start-data/data/photos';
import { requests } from '@minomarkt/infra/start-data/data/requests';
import {
    pickupDays,
    settings,
    telegramChats,
} from '@minomarkt/infra/start-data/data/settings';
import { terms } from '@minomarkt/infra/start-data/data/terms';
import {
    CategoryKind,
    ChoiceKind,
    DishUnit,
    PriceRule,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import {
    OrderState,
    PayState,
    VatClass,
    WayToPay,
} from '@minomarkt/shared/values/order';
import {
    FormKind,
    RequestBox,
    SignupState,
} from '@minomarkt/shared/values/requests';
import { describe, expect, it } from 'vitest';

const blockFolder = resolve(
    import.meta.dirname,
    '../../../apps/web/src/blocks',
);

const photoFolder = resolve(
    import.meta.dirname,
    '../../../infra/start-data/data/photos',
);

const everything = JSON.stringify([
    categories,
    choiceGroups,
    content,
    coupons,
    customers,
    dishes,
    offers,
    orders,
    packages,
    photos,
    pickupDays,
    requests,
    settings,
    staff,
    tags,
    telegramChats,
    terms,
]);

const lists = {
    articles: content.articles,
    categories,
    choiceGroups,
    choices: choiceGroups.flatMap((group) => group.choices),
    coupons,
    customers,
    dishes,
    offers,
    orders,
    packages,
    pages: content.pages,
    partnerLogos: content.partnerLogos,
    photoFolders,
    photos,
    questionGroups: content.questionGroups,
    questions: content.questions,
    quotes: content.quotes,
    requests,
    staff,
    tags,
    terms,
    topics: content.topics,
};

function dishOf(key: string) {
    const dish = dishes.find((entry) => entry.key === key);
    if (!dish) {
        throw new Error(`No dish ${key}`);
    }
    return dish;
}

function problemsOfLine(dishKey: string, chosen: readonly string[]): string[] {
    const groups = choiceGroups.filter((group) =>
        dishOf(dishKey).choiceGroups.includes(group.key),
    );
    const known = new Set(
        groups.flatMap((group) =>
            group.choices.map((choice): string => choice.key),
        ),
    );
    const problems = chosen.filter((choice) => !known.has(choice));
    problems.push(
        ...groups
            .flatMap((group) => group.choices)
            .filter(
                (choice) =>
                    chosen.includes(choice.key) &&
                    choice.availability !== Availability.On,
            )
            .map((choice) => choice.key),
    );
    for (const group of groups) {
        const count = group.choices.filter((choice) =>
            chosen.includes(choice.key),
        ).length;
        const isShown =
            group.shownWhen === null ||
            group.shownWhen.choices.some((choice) => chosen.includes(choice));
        const minimum = isShown && group.isRequired ? group.minimum : 0;
        const maximum = group.maximum === 0 ? Infinity : group.maximum;
        if (count < minimum || count > (isShown ? maximum : 0)) {
            problems.push(group.key);
        }
    }
    return problems;
}

describe('the invented data', () => {
    it.each(Object.entries(lists))('has every key of %s once', (_, list) => {
        const keys = list.map((entry) => entry.key);
        expect(new Set(keys).size).toBe(keys.length);
    });

    it('uses only addresses that nobody can have', () => {
        const emails = everything.match(/[\w.*-]+@[\w.-]+/g) ?? [];
        const sites = everything.match(/https?:\/\/[^/"\s\\]+/g) ?? [];
        expect(emails.length).toBeGreaterThan(0);
        expect(sites.length).toBeGreaterThan(0);
        for (const address of [...emails, ...sites]) {
            expect(address).toMatch(/[@./]example\.test$/);
        }
    });

    it('uses only phone numbers whose local part starts with a zero', () => {
        const numbers = everything.match(/\+\d+/g) ?? [];
        expect(numbers.length).toBeGreaterThan(0);
        for (const number of numbers) {
            expect(number).toMatch(/^\+31(?:200000|6000000)\d{2,3}$/);
        }
    });

    it('has a file for every photo and a photo for every file', () => {
        expect(photos.map((photo) => photo.file).sort()).toEqual(
            readdirSync(photoFolder).sort(),
        );
        for (const photo of photos) {
            expect(existsSync(resolve(photoFolder, photo.file))).toBe(true);
        }
    });

    it('has folders in folders', () => {
        const keys = photoFolders.map((folder) => folder.key);
        const parents = photoFolders.flatMap((folder) => folder.parent ?? []);
        expect(parents.length).toBeGreaterThan(0);
        expect(keys).toEqual(expect.arrayContaining(parents));
    });
});

describe('the catalogue', () => {
    it('has every kind of category, term, unit and package rule', () => {
        expect(categories.map((entry) => entry.kind)).toEqual(
            expect.arrayContaining(Object.values(CategoryKind)),
        );
        expect(terms.map((entry) => entry.kind)).toEqual(
            expect.arrayContaining(Object.values(TermKind)),
        );
        expect(dishes.map((entry) => entry.unit)).toEqual(
            expect.arrayContaining(Object.values(DishUnit)),
        );
        expect(packages.map((entry) => entry.price.rule)).toEqual(
            expect.arrayContaining(Object.values(PriceRule)),
        );
    });

    it('has every state of a dish', () => {
        expect(dishes.map((entry) => entry.vat)).toEqual(
            expect.arrayContaining(Object.values(VatClass)),
        );
        expect(dishes.map((entry) => entry.availability)).toEqual(
            expect.arrayContaining(Object.values(Availability)),
        );
        expect(dishes.map((entry) => entry.isPackaged)).toEqual(
            expect.arrayContaining([true, false, null]),
        );
        expect(dishes.some((entry) => entry.depositCents !== null)).toBe(true);
        expect(dishes.some((entry) => entry.stock === 0)).toBe(true);
        expect(dishes.some((entry) => entry.allowBackorder)).toBe(true);
        expect(dishes.some((entry) => entry.isOncePerOrder)).toBe(true);
        expect(dishes.some((entry) => entry.isHidden)).toBe(true);
        expect(dishes.some((entry) => !entry.areAllergensChecked)).toBe(true);
        expect(dishes.some((entry) => entry.publishAt !== null)).toBe(true);
    });

    it('gives every preorder a stock number', () => {
        const preorders = dishes.filter((entry) => entry.preorder !== null);
        expect(preorders.length).toBeGreaterThan(0);
        for (const dish of preorders) {
            expect(dish.stock).not.toBeNull();
        }
    });

    it('gives every published dish a VAT rate', () => {
        for (const dish of dishes) {
            if (dish.state === PublishState.Published) {
                expect(dish.vat).not.toBeNull();
            }
        }
    });

    it('has both kinds of choices, a condition and own values per dish', () => {
        expect(choiceGroups.map((group) => group.kind)).toEqual(
            expect.arrayContaining(Object.values(ChoiceKind)),
        );
        expect(choiceGroups.some((group) => group.maximum === 0)).toBe(true);
        for (const { shownWhen } of choiceGroups) {
            if (shownWhen) {
                const parent = choiceGroups.find(
                    (group) => group.key === shownWhen.group,
                );
                expect(parent?.choices.map((choice) => choice.key)).toEqual(
                    expect.arrayContaining([...shownWhen.choices]),
                );
            }
        }
        const changes = dishes.flatMap((dish) => dish.choiceChanges);
        expect(changes.some((change) => change.priceCents !== null)).toBe(true);
        expect(changes.some((change) => change.stock !== null)).toBe(true);
        expect(changes.some((change) => change.label !== null)).toBe(true);
        expect(changes.some((change) => change.availability !== null)).toBe(
            true,
        );
    });

    it('changes only choices that the dish has', () => {
        for (const dish of dishes) {
            const own = choiceGroups
                .filter((group) => dish.choiceGroups.includes(group.key))
                .flatMap((group) => group.choices.map((choice) => choice.key));
            for (const change of dish.choiceChanges) {
                expect(own).toContain(change.choice);
            }
        }
    });

    it('names only extras that exist', () => {
        const extras = dishes.flatMap((dish) => dish.extras);
        expect(dishes.map((dish): string => dish.key)).toEqual(
            expect.arrayContaining(extras),
        );
    });

    it('makes every offer cheaper than the normal price', () => {
        for (const { dish, priceCents } of offers.flatMap(
            (offer) => offer.prices,
        )) {
            expect(priceCents).toBeLessThan(dishOf(dish).priceCents);
        }
    });

    it('uses every condition of a coupon', () => {
        expect(coupons.some((entry) => entry.minimumCents !== null)).toBe(true);
        expect(coupons.some((entry) => entry.maximumCents !== null)).toBe(true);
        expect(coupons.some((entry) => entry.isNotWithOffers)).toBe(true);
        expect(coupons.some((entry) => entry.onlyDishes.length > 0)).toBe(true);
        expect(coupons.some((entry) => entry.onlyCategories.length > 0)).toBe(
            true,
        );
        expect(coupons.some((entry) => entry.notDishes.length > 0)).toBe(true);
        expect(coupons.some((entry) => entry.notCategories.length > 0)).toBe(
            true,
        );
        expect(coupons.some((entry) => entry.maxItems !== null)).toBe(true);
        expect(coupons.some((entry) => entry.allowedEmails.length > 0)).toBe(
            true,
        );
        expect(coupons.some((entry) => entry.standsAlone)).toBe(true);
        expect(coupons.some((entry) => entry.timesPerPerson !== null)).toBe(
            true,
        );
        expect(coupons.some((entry) => entry.timesInTotal !== null)).toBe(true);
        expect(coupons.filter((entry) => entry.isWelcomeOffer)).toHaveLength(1);
        expect(
            coupons.find((entry) => entry.key === settings.welcome.coupon)
                ?.isWelcomeOffer,
        ).toBe(true);
    });
});

describe('the orders', () => {
    it('have every state, pay state, way to pay and answer', () => {
        expect(orders.map((order) => order.state)).toEqual(
            expect.arrayContaining(Object.values(OrderState)),
        );
        expect(orders.map((order) => order.payState)).toEqual(
            expect.arrayContaining(Object.values(PayState)),
        );
        expect(orders.map((order) => order.payment.way)).toEqual(
            expect.arrayContaining(Object.values(WayToPay)),
        );
        const answers = orders.flatMap((order) =>
            order.payment.way === WayToPay.Online
                ? order.payment.attempts.map((attempt) => attempt.answer)
                : [],
        );
        expect(answers).toEqual(
            expect.arrayContaining(Object.values(PaymentAnswer)),
        );
    });

    it('hold one that is ready today', () => {
        expect(
            orders.filter(
                ({ pickupAt, state }) =>
                    pickupAt.daysFromNow === 0 && state === OrderState.Ready,
            ),
        ).toHaveLength(1);
    });

    it('come from customers, and from guests with and without email', () => {
        const guests = orders.flatMap((order) =>
            'guest' in order.buyer ? [order.buyer.guest] : [],
        );
        expect(orders.some((order) => 'customer' in order.buyer)).toBe(true);
        expect(guests.some((guest) => guest.email === null)).toBe(true);
        expect(guests.some((guest) => guest.email !== null)).toBe(true);
    });

    it.each(orders.map((order) => [order.key, order] as const))(
        'can be ordered: %s',
        (_, order) => {
            for (const line of order.lines) {
                const dish = dishOf(line.dish);
                expect(dish.state).toBe(PublishState.Published);
                expect(dish.availability).toBe(Availability.On);
                expect(problemsOfLine(line.dish, line.choices)).toEqual([]);
                if (dish.preorder) {
                    expect(order.pickupAt.daysFromNow).toBe(
                        dish.preorder.pickupInDays,
                    );
                }
            }
            for (const ordered of order.packages) {
                const items =
                    packages.find((entry) => entry.key === ordered.package)
                        ?.items ?? [];
                expect(items.length).toBeGreaterThan(0);
                for (const item of items) {
                    const chosen = ordered.choices.find(
                        (entry) => entry.dish === item.dish,
                    );
                    expect(
                        problemsOfLine(item.dish, chosen?.choices ?? []),
                    ).toEqual([]);
                }
                expect(items.map((item) => item.dish)).toEqual(
                    expect.arrayContaining(
                        ordered.choices.map((entry) => entry.dish),
                    ),
                );
            }
        },
    );

    it('hold no allergen that the customer avoids', () => {
        for (const { buyer, lines, packages: ordered } of orders) {
            const avoided =
                'customer' in buyer
                    ? customers.find((entry) => entry.key === buyer.customer)
                          ?.avoidedAllergens
                    : [];
            const eaten = [
                ...lines,
                ...ordered.flatMap((entry) => entry.choices),
                ...ordered.flatMap((entry) =>
                    (
                        packages.find((one) => one.key === entry.package)
                            ?.items ?? []
                    ).map((item) => ({
                        dish: item.dish,
                        choices: [] as readonly string[],
                    })),
                ),
            ];
            const found = eaten.flatMap((line) => [
                ...dishOf(line.dish).terms,
                ...choiceGroups
                    .flatMap((group) => group.choices)
                    .filter((choice) =>
                        line.choices.some((key) => key === choice.key),
                    )
                    .flatMap((choice) => choice.allergens),
            ]);
            expect(found.filter((term) => avoided?.includes(term))).toEqual([]);
        }
    });

    it('spend no more points than the customer has', () => {
        for (const customer of customers) {
            const has = customer.points.reduce(
                (sum, gift) => sum + gift.points,
                0,
            );
            const spent = orders
                .filter(
                    (order) =>
                        'customer' in order.buyer &&
                        order.buyer.customer === customer.key,
                )
                .reduce((sum, order) => sum + order.points, 0);
            expect(spent).toBeLessThanOrEqual(Math.max(has, 0));
        }
    });
});

describe('the requests', () => {
    it('are read and unread, open and closed, in both forms of the shop', () => {
        const ofShop = requests.filter(
            ({ answers }) => answers.form !== FormKind.Newsletter,
        );
        expect(new Set(ofShop.map(({ isRead }) => isRead))).toEqual(
            new Set([true, false]),
        );
        expect(ofShop.some(({ closedAt }) => closedAt !== null)).toBe(true);
        expect(ofShop.some(({ assignedTo }) => assignedTo !== null)).toBe(true);
    });

    it('have all three forms, every box and every state of a signup', () => {
        expect(requests.map((request) => request.answers.form)).toEqual(
            expect.arrayContaining(Object.values(FormKind)),
        );
        expect(requests.map((request) => request.box)).toEqual(
            expect.arrayContaining(Object.values(RequestBox)),
        );
        expect(
            requests.flatMap((request) =>
                request.answers.form === FormKind.Newsletter
                    ? [request.answers.signup]
                    : [],
            ),
        ).toEqual(expect.arrayContaining(Object.values(SignupState)));
    });
});

describe('the pages', () => {
    it('use every block, two of them inside a text', () => {
        const names = content.pages.flatMap((page) =>
            page.blocks.map((block): string => block.block),
        );
        const inTexts = content.pages.flatMap(({ text }) =>
            text.flatMap((part) => (part.kind === 'block' ? [part.block] : [])),
        );
        expect(inTexts.toSorted()).toEqual(['consent-switches', 'cookie-list']);
        expect([...new Set([...names, ...inTexts])].sort()).toEqual(
            readdirSync(blockFolder).sort(),
        );
    });

    it('have a draft, a planned page, a password and a dish that is gone', () => {
        const kinds = content.pages.map((page) => page.state.kind);
        expect(kinds).toEqual(expect.arrayContaining(['draft', 'planned']));
        expect(content.pages.some((page) => page.password !== null)).toBe(true);
        expect(JSON.stringify(content.pages)).toContain(content.GONE_DISH);
        expect(dishes.map((dish): string => dish.key)).not.toContain(
            content.GONE_DISH,
        );
    });

    it('link only to pages and articles that exist', () => {
        const text = JSON.stringify([
            content.articles,
            content.menus,
            content.pages,
            content.redirects,
        ]);
        const linked = (kind: string) =>
            [...text.matchAll(new RegExp(`"${kind}":"([^"]+)"`, 'g'))].map(
                (match) => match[1],
            );
        expect(content.pages.map((page) => page.key)).toEqual(
            expect.arrayContaining([
                ...linked('page'),
                ...Object.values(content.pageLinks),
            ]),
        );
        expect(content.articles.map((article) => article.key)).toEqual(
            expect.arrayContaining(linked('article')),
        );
        expect(content.topics.map((topic): string => topic.key)).toEqual(
            expect.arrayContaining(linked('topic')),
        );
    });
});
