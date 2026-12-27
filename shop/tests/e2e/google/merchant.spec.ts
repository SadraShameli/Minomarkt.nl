import {
    mayLeave,
    OutsideService,
    readMode,
    ShopMode,
} from '@minomarkt/shared/mode';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { dashboard, inDatabase } from '../access/own-staff.ts';
import { dishOf } from '../menu/shop-data.ts';
import { sendConfirmed } from '../settings/settings-page.ts';
import {
    ARRIVES_WITHIN_MS,
    type DishKey,
    expect,
    type GoogleShop,
    type SentProduct,
    test,
} from './google-shop.ts';

const DISH = 'burger-tractor';
const IN_STOCK = 'IN_STOCK';
const OUT_OF_STOCK = 'OUT_OF_STOCK';
const DAYS_AT_GOOGLE = 25;
const DAY_MS = 86_400_000;

const IDS = [
    ['pizza-zonnewijzer', 'gla_1001'],
    ['pizza-kompas', 'gla_1002'],
    ['calzone-vuurtoren', 'gla_1003'],
    ['kumpir-wolkenveld', 'gla_1004'],
    ['kumpir-duinpad', 'gla_1005'],
    ['plaatbrood-molenwiek', 'gla_1006'],
    ['plaatbrood-regenboog', 'gla_1007'],
    ['rol-noorderwind', 'gla_1008'],
    ['rol-tuinhek', 'gla_1009'],
    ['bak-driehoog', 'gla_1010'],
    ['bak-groentedek', 'gla_1011'],
    ['schaal-kampvuur', 'gla_1012'],
    ['feestschaal-lantaarn', 'gla_1013'],
    ['gemiste-feestschaal', 'gla_1014'],
    ['gehakt-per-kilo', 'gla_1015'],
    ['burger-tractor', 'gla_1016'],
    ['burger-moestuin', 'gla_1017'],
    ['salade-vijver', 'gla_1018'],
    ['salade-boomgaard', 'gla_1019'],
    ['limonade-vlierwolk', 'gla_1020'],
    ['water-bron', 'gla_1021'],
    ['thee-ochtendmist', 'gla_1022'],
    ['yoghurtdrank-sneeuw', 'gla_1023'],
    ['taart-honingraat', 'gla_1024'],
    ['pudding-schemer', 'gla_1025'],
    ['linnen-tas', 'gla_1026'],
] as const satisfies readonly (readonly [DishKey, string])[];

const Made = z.object({ id: z.string() });
const Again = z
    .array(z.object({ next_attempt_at: z.coerce.date() }))
    .length(1);

async function sendAll(google: GoogleShop): Promise<void> {
    await google.fillIn();
    await google.connect();
    const { products } = await google.runJob();
    expect(products.state).toBe('compared');
}

async function sentProduct(
    google: GoogleShop,
    key: DishKey,
): Promise<SentProduct> {
    const product = await google.productOf(key);
    if (product === null) {
        throw new Error(`Google has no ${key}.`);
    }
    return product;
}

async function expectAtGoogle(
    google: GoogleShop,
    key: DishKey,
    attributes: object,
): Promise<void> {
    await expect
        .poll(
            async () => (await google.productOf(key))?.productAttributes ?? {},
            { timeout: ARRIVES_WITHIN_MS },
        )
        .toMatchObject(attributes);
}

async function expectGone(google: GoogleShop, key: DishKey): Promise<void> {
    await expect
        .poll(() => google.productOf(key), { timeout: ARRIVES_WITHIN_MS })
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
        expect(ended.ok()).toBe(true);
    });
}

test.describe('the dishes in Merchant Center', () => {
    test.describe.configure({ timeout: ARRIVES_WITHIN_MS * 3 });

    test('scenario 3.1: follow every change of a dish', async ({ google }) => {
        await sendAll(google);
        const before = await sentProduct(google, DISH);
        expect(before.productAttributes.imageLink).toBeDefined();
        const id = await google.idOf(DISH);
        const { dish: salad } = await google.readDish(
            await google.idOf('salade-vijver'),
        );
        await google.changeDish(DISH, {
            category_ids: salad.category_ids,
            description: 'Een nieuwe verzonnen tekst.',
            photos: [],
            price_cents: 951,
            title: 'Burger Trekker',
        });
        await expectAtGoogle(google, DISH, {
            description: 'Een nieuwe verzonnen tekst.',
            price: { amountMicros: '9510000' },
            productTypes: ['Salades'],
            title: 'Burger Trekker',
        });
        const after = await sentProduct(google, DISH);
        expect(after.productAttributes.imageLink).toBeUndefined();
        expect(after.offerId).toBe(before.offerId);

        await giveOffer(google, id, 799);
        await expectAtGoogle(google, DISH, {
            price: { amountMicros: '9510000' },
            salePrice: { amountMicros: '7990000' },
        });
    });

    test('scenario 3.2: say when a dish is off or sold out', async ({
        google,
    }) => {
        await sendAll(google);
        const id = await google.idOf(DISH);
        await expectAtGoogle(google, DISH, { availability: IN_STOCK });
        await switchDish(google, id, 'off');
        try {
            await expectAtGoogle(google, DISH, {
                availability: OUT_OF_STOCK,
            });
        } finally {
            await switchDish(google, id, 'on');
        }
        await expectAtGoogle(google, DISH, { availability: IN_STOCK });

        const before = await setStock(google, id, 0);
        try {
            await expectAtGoogle(google, DISH, {
                availability: OUT_OF_STOCK,
            });
        } finally {
            await setStock(google, id, before);
        }
        await expectAtGoogle(google, DISH, { availability: IN_STOCK });
    });

    for (const [name, change] of [
        ['hidden from the list', { details: { hidden: true } }],
        ['no longer published', { status: 'draft' }],
    ] as const) {
        test(`scenario 3.3: leave when a dish is ${name}`, async ({
            google,
        }) => {
            await sendAll(google);
            const { offerId } = await sentProduct(google, DISH);
            await google.changeDish(DISH, change);
            await expectGone(google, DISH);
            await google.putBack();
            await expectAtGoogle(google, DISH, {
                title: dishOf(DISH).name,
            });
            expect((await sentProduct(google, DISH)).offerId).toBe(offerId);
        });
    }

    test('scenario 3.4: are sent again after 25 days', async ({ google }) => {
        await sendAll(google);
        const id = await google.idOf(DISH);
        const readAgain = () =>
            inDatabase(async (sql) => {
                const [row] = Again.parse([
                    ...(await sql`select "next_attempt_at" from "outside_copy" where "service" = ${OutsideCopyService.Merchant} and "subject" = ${id}`),
                ]);
                return row?.next_attempt_at ?? new Date(0);
            });
        const daysLeft = async () =>
            Math.round(
                ((await readAgain()).getTime() - Date.now()) / DAY_MS,
            );
        expect(await daysLeft()).toBe(DAYS_AT_GOOGLE);
        await google.forgetProduct(await sentProduct(google, DISH));
        await google.runJob();
        expect(await google.productOf(DISH)).toBeNull();
        await inDatabase(
            (sql) =>
                sql`update "outside_copy" set "next_attempt_at" = now() where "service" = ${OutsideCopyService.Merchant} and "subject" = ${id}`,
        );
        await google.runJob();
        await expectAtGoogle(google, DISH, { title: dishOf(DISH).name });
        expect(await daysLeft()).toBe(DAYS_AT_GOOGLE);
    });

    test('scenario 3.5: keep the ids they had, each of them once', async ({
        google,
    }) => {
        await sendAll(google);
        const readIds = () =>
            Promise.all(
                IDS.map(async ([key]) => [
                    key,
                    (await google.productOf(key))?.offerId,
                ]),
            );
        expect(await readIds()).toEqual(IDS);
        const before = (await google.products()).length;
        await google.changeDish(DISH, { title: 'Burger Trekker' });
        await expectAtGoogle(google, DISH, { title: 'Burger Trekker' });
        await google.runJob();
        expect(await readIds()).toEqual(IDS);
        expect(await google.products()).toHaveLength(before);
    });

    test('scenario 3.6: arrive while Google refuses one of them', async ({
        google,
    }) => {
        await sendAll(google);
        const reason = 'Verzonnen reden van Google';
        await google.refuse(await sentProduct(google, DISH), reason);
        await google.changeDish('burger-moestuin', {
            title: 'Burger Achtertuin',
        });
        const { products } = await google.runJob();
        expect(products.verdict).toEqual({
            refused: 1,
            shown: [{ name: dishOf(DISH).name, reason }],
        });
        await expectAtGoogle(google, 'burger-moestuin', {
            title: 'Burger Achtertuin',
        });
    });

    test('scenario 3.7: get a change whose message was lost', async ({
        google,
    }) => {
        await sendAll(google);
        const id = await google.idOf(DISH);
        const rename = async (name: string): Promise<void> => {
            await inDatabase(
                (sql) =>
                    sql`update "product" set "title" = ${name} where "id" = ${id}`,
            );
        };
        google.undoLater(() => rename(dishOf(DISH).name));
        await rename('Burger zonder bericht');
        expect((await sentProduct(google, DISH)).productAttributes.title).toBe(
            dishOf(DISH).name,
        );
        await google.runJob();
        expect((await sentProduct(google, DISH)).productAttributes.title).toBe(
            'Burger zonder bericht',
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
