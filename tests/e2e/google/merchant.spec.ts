import {
    mayLeave,
    OutsideService,
    readMode,
    ShopMode,
} from '@minomarkt/shared/mode';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { dashboard, inDatabase } from '../access/own-staff.ts';
import type { CatalogueMaker, OwnDish } from '../fixtures/catalogue-maker.ts';
import type { FoundMenu } from '../fixtures/found-menu.ts';
import { sendConfirmed } from '../settings/settings-page.ts';
import {
    ARRIVES_WITHIN_MS,
    expect,
    type GoogleShop,
    type SentProduct,
    test,
} from './google-shop.ts';

const NOT_FOUND = 404;
const IN_STOCK = 'IN_STOCK';
const OUT_OF_STOCK = 'OUT_OF_STOCK';
const DAYS_AT_GOOGLE = 25;
const DAY_MS = 86_400_000;

const Made = z.object({ id: z.string() });
const Again = z.array(z.object({ next_attempt_at: z.coerce.date() })).length(1);

async function makeListed(
    make: CatalogueMaker,
    menu: FoundMenu,
): Promise<OwnDish> {
    const [category] = await menu.categories();
    const photo = (await menu.listed()).find((dish) => dish.photo)?.photo;
    if (category === undefined || !photo) {
        throw new Error('The menu needs a category and a dish with a photo.');
    }
    const { address, alternativeText, id } = photo;
    const dish = await make.dish({
        change: {
            category_ids: [category.id],
            photos: [{ address, alternativeText, photo_id: id }],
        },
        details: { hidden: false },
    });
    await menu.shown(dish);
    return dish;
}

async function sendAll(google: GoogleShop): Promise<void> {
    await google.fillIn();
    await google.connect();
    const { products } = await google.runJob();
    expect(products.state).toBe('compared');
}

async function sentProduct(
    google: GoogleShop,
    dish: OwnDish,
): Promise<SentProduct> {
    const product = await google.productOf(dish);
    if (product === null) {
        throw new Error(`Google has no ${dish.name}.`);
    }
    return product;
}

async function expectAtGoogle(
    google: GoogleShop,
    dish: OwnDish,
    attributes: Record<string, unknown>,
): Promise<void> {
    await expect
        .poll(
            async () => (await google.productOf(dish))?.productAttributes ?? {},
            { timeout: ARRIVES_WITHIN_MS },
        )
        .toMatchObject(attributes);
}

async function expectGone(google: GoogleShop, dish: OwnDish): Promise<void> {
    await expect
        .poll(() => google.productOf(dish), { timeout: ARRIVES_WITHIN_MS })
        .toBeNull();
}

async function switchDish(
    google: GoogleShop,
    id: string,
    wanted: 'off' | 'on',
): Promise<void> {
    await sendConfirmed(google.page, '/admin/shop/availability', {
        id,
        seen: wanted === 'on' ? 'off' : 'on',
        wanted,
    });
}

async function setStock(
    google: GoogleShop,
    id: string,
    number: number | null,
): Promise<number | null> {
    const { stock, version } = await google.readDish(id);
    await sendConfirmed(google.page, `/admin/shop/dishes/${id}/stock`, {
        number,
        seen_number: stock.number,
        version,
    });
    return stock.number;
}

async function giveOffer(
    google: GoogleShop,
    dishId: string,
    cents: number,
): Promise<void> {
    const { request } = google.page;
    const answer = await request.post(dashboard('/admin/shop/offers'), {
        data: {
            dish_id: dishId,
            ends_at: null,
            price_cents: cents,
            starts_at: null,
        },
    });
    expect(answer.ok(), `offer: ${answer.status()}`).toBe(true);
    const { id } = Made.parse(await answer.json());
    google.undoLater(async () => {
        const ended = await request.delete(
            dashboard(`/admin/shop/offers/${id}`),
        );
        expect(ended.ok() || ended.status() === NOT_FOUND).toBe(true);
    });
}

test.describe('the dishes in Merchant Center', () => {
    test.describe.configure({ timeout: ARRIVES_WITHIN_MS * 3 });

    test('scenario 3.1: follow every change of a dish', async ({
        google,
        make,
        menu,
    }) => {
        const dish = await makeListed(make, menu);
        await sendAll(google);
        const before = await sentProduct(google, dish);
        expect(before.productAttributes.imageLink).toBeDefined();
        const [, category] = await menu.categories();
        await google.changeDish(dish, {
            category_ids: [category?.id],
            description: 'Een nieuwe verzonnen tekst.',
            photos: [],
            price_cents: 951,
            title: 'Verzonnen trekker',
        });
        await expectAtGoogle(google, dish, {
            description: 'Een nieuwe verzonnen tekst.',
            price: { amountMicros: '9510000' },
            productTypes: [category?.name],
            title: 'Verzonnen trekker',
        });
        const after = await sentProduct(google, dish);
        expect(after.productAttributes.imageLink).toBeUndefined();
        expect(after.offerId).toBe(before.offerId);

        await giveOffer(google, dish.id, 799);
        await expectAtGoogle(google, dish, {
            price: { amountMicros: '9510000' },
            salePrice: { amountMicros: '7990000' },
        });
    });

    test('scenario 3.2: say when a dish is off or sold out', async ({
        google,
        make,
        menu,
    }) => {
        const dish = await makeListed(make, menu);
        await sendAll(google);
        const { id } = dish;
        await expectAtGoogle(google, dish, { availability: IN_STOCK });
        await switchDish(google, id, 'off');
        try {
            await expectAtGoogle(google, dish, {
                availability: OUT_OF_STOCK,
            });
        } finally {
            await switchDish(google, id, 'on');
        }
        await expectAtGoogle(google, dish, { availability: IN_STOCK });

        const before = await setStock(google, id, 0);
        try {
            await expectAtGoogle(google, dish, {
                availability: OUT_OF_STOCK,
            });
        } finally {
            await setStock(google, id, before);
        }
        await expectAtGoogle(google, dish, { availability: IN_STOCK });
    });

    for (const [name, change] of [
        ['hidden from the list', { details: { hidden: true } }],
        ['no longer published', { status: 'draft' }],
    ] as const) {
        test(`scenario 3.3: leave when a dish is ${name}`, async ({
            google,
            make,
            menu,
        }) => {
            const dish = await makeListed(make, menu);
            await sendAll(google);
            const { offerId } = await sentProduct(google, dish);
            await google.changeDish(dish, change);
            await expectGone(google, dish);
            await google.putBack();
            await expectAtGoogle(google, dish, {
                title: dish.name,
            });
            expect((await sentProduct(google, dish)).offerId).toBe(offerId);
        });
    }

    test('scenario 3.4: are sent again after 25 days', async ({
        google,
        make,
        menu,
    }) => {
        const dish = await makeListed(make, menu);
        await sendAll(google);
        const { id } = dish;
        const readAgain = () =>
            inDatabase(async (sql) => {
                const [row] = Again.parse([
                    ...(await sql<
                        unknown[]
                    >`select "next_attempt_at" from "outside_copy" where "service" = ${OutsideCopyService.Merchant} and "subject" = ${id}`),
                ]);
                return row?.next_attempt_at ?? new Date(0);
            });
        const daysLeft = async () =>
            Math.round(((await readAgain()).getTime() - Date.now()) / DAY_MS);
        expect(await daysLeft()).toBe(DAYS_AT_GOOGLE);
        await google.forgetProduct(await sentProduct(google, dish));
        await google.runJob();
        expect(await google.productOf(dish)).toBeNull();
        await inDatabase(
            (sql) =>
                sql`update "outside_copy" set "next_attempt_at" = now() where "service" = ${OutsideCopyService.Merchant} and "subject" = ${id}`,
        );
        await google.runJob();
        await expectAtGoogle(google, dish, { title: dish.name });
        expect(await daysLeft()).toBe(DAYS_AT_GOOGLE);
    });

    test('scenario 3.5: keep the ids they had, each of them once', async ({
        google,
        make,
        menu,
    }) => {
        const dish = await makeListed(make, menu);
        await sendAll(google);
        const readIds = async () =>
            (await google.products()).map(({ offerId }) => offerId).toSorted();
        const before = await readIds();
        expect(new Set(before).size).toBe(before.length);
        const [known = null] = await menu.listed();
        const sent = known && (await google.productOf(known));
        expect(sent?.offerId).toBe(`gla_${known?.googleId}`);
        await google.changeDish(dish, { title: 'Verzonnen trekker' });
        await expectAtGoogle(google, dish, { title: 'Verzonnen trekker' });
        await google.runJob();
        expect(await readIds()).toEqual(before);
    });

    test('scenario 3.6: arrive while Google refuses one of them', async ({
        google,
        make,
        menu,
    }) => {
        const dish = await makeListed(make, menu);
        const other = await makeListed(make, menu);
        await sendAll(google);
        const reason = 'Verzonnen reden van Google';
        await google.refuse(await sentProduct(google, dish), reason);
        await google.changeDish(other, {
            title: 'Verzonnen achtertuin',
        });
        const { products } = await google.runJob();
        expect(products.verdict).toEqual({
            refused: 1,
            shown: [{ name: dish.name, reason }],
        });
        await expectAtGoogle(google, other, {
            title: 'Verzonnen achtertuin',
        });
    });

    test('scenario 3.7: get a change whose message was lost', async ({
        google,
        make,
        menu,
    }) => {
        const dish = await makeListed(make, menu);
        await sendAll(google);
        const { id } = dish;
        const rename = async (name: string): Promise<void> => {
            await inDatabase(
                (sql) =>
                    sql`update "product" set "title" = ${name} where "id" = ${id}`,
            );
        };
        google.undoLater(() => rename(dish.name));
        await rename('Verzonnen zonder bericht');
        expect((await sentProduct(google, dish)).productAttributes.title).toBe(
            dish.name,
        );
        await google.runJob();
        expect((await sentProduct(google, dish)).productAttributes.title).toBe(
            'Verzonnen zonder bericht',
        );
    });

    test('scenario 4.1: go nowhere from a shop that is not live', async ({
        google,
    }) => {
        expect(readMode()).not.toBe(ShopMode.Live);
        await sendAll(google);
        expect((await google.products()).length).toBeGreaterThan(0);
        for (const service of [
            OutsideService.Google,
            OutsideService.MerchantCenter,
        ]) {
            expect(mayLeave(service), service).toBe(false);
        }
    });
});
