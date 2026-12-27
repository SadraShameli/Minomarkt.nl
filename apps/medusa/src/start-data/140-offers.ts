import type { ExecArgs } from '@medusajs/framework/types';
import { PriceListStatus, PriceListType } from '@medusajs/framework/utils';
import {
    type DishKey,
    type Offer,
    offers,
} from '@minomarkt/infra/start-data/data/dishes';
import { toEuros } from '@minomarkt/money';

import { readDishVariantId } from '../workflows/catalogue/dish-variant';
import { readOfferLists } from '../workflows/catalogue/offer-rows';
import { setOffer } from '../workflows/catalogue/set-offer';
import { dateOf, newAct, readDishIds } from './example-shop';

type Container = ExecArgs['container'];

const OFFER_STATES = {
    active: PriceListStatus.ACTIVE,
    draft: PriceListStatus.DRAFT,
} as const satisfies Record<Offer['state'], PriceListStatus>;

async function describePrices(
    container: Container,
    { name, prices }: Offer,
    dishIds: ReadonlyMap<DishKey, string>,
) {
    return Promise.all(
        prices.map(async ({ dish, priceCents }) => {
            const productId = dishIds.get(dish);
            if (productId === undefined) {
                throw new Error(`There is no dish ${dish} for ${name}`);
            }
            return {
                amount: Number(toEuros(priceCents)),
                currency_code: 'eur',
                variant_id: await readDishVariantId(container, productId),
            };
        }),
    );
}

async function ensureOffers(
    container: Container,
    dishIds: ReadonlyMap<DishKey, string>,
): Promise<void> {
    const known = await readOfferLists(container);
    for (const offer of offers) {
        if (known.some(({ title }) => title === offer.name)) {
            continue;
        }
        await setOffer(container).run({
            input: {
                ...newAct(),
                list: {
                    ends_at: dateOf(offer.endsAt).toISOString(),
                    starts_at: dateOf(offer.startsAt).toISOString(),
                    status: OFFER_STATES[offer.state],
                    title: offer.name,
                    type: PriceListType.SALE,
                },
                listId: null,
                prices: {
                    create: await describePrices(container, offer, dishIds),
                    delete: [],
                    update: [],
                },
            },
        });
    }
}

export default async function loadOffers({
    container,
}: ExecArgs): Promise<void> {
    await ensureOffers(container, await readDishIds(container));
}
