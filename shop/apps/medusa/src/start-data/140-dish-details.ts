import type { ExecArgs } from '@medusajs/framework/types';
import {
    Modules,
    PriceListStatus,
    PriceListType,
} from '@medusajs/framework/utils';
import { updateProductCategoriesWorkflow } from '@medusajs/medusa/core-flows';
import { toEuros } from '@minomarkt/money';

import {
    categories,
    type Dish,
    type DishKey,
    dishes,
    type Offer,
    offers,
} from '../../../../infra/start-data/data/dishes.ts';
import type { PhotoKey } from '../../../../infra/start-data/data/photos.ts';
import type { TermKey } from '../../../../infra/start-data/data/terms.ts';
import { readDishVariantId } from '../workflows/catalogue/dish-variant';
import { readOfferLists } from '../workflows/catalogue/offer-rows';
import { readLastVersionId } from '../workflows/catalogue/read-version';
import { saveDish } from '../workflows/catalogue/save-dish';
import type {
    ChosenPhoto,
    DishChange,
} from '../workflows/catalogue/schemas';
import { setOffer } from '../workflows/catalogue/set-offer';
import { readDishContent } from '../workflows/catalogue/write-version';
import {
    dateOf,
    newAct,
    pick,
    readDishIds,
    readPhotos,
    readTermIds,
} from './example-shop';

type Container = ExecArgs['container'];
type Photos = ReadonlyMap<PhotoKey, ChosenPhoto>;

const OFFER_STATES = {
    active: PriceListStatus.ACTIVE,
    draft: PriceListStatus.DRAFT,
} as const satisfies Record<Offer['state'], PriceListStatus>;

async function findMissingParts(
    container: Container,
    productId: string,
    dish: Dish,
    photos: Photos,
    termIds: ReadonlyMap<TermKey, string>,
): Promise<DishChange> {
    const stored = await readDishContent(container, productId);
    const wantedPhotos = dish.photos.flatMap((key) => photos.get(key) ?? []);
    const wantedTerms = pick(termIds, dish.terms);
    return {
        ...(stored.photos.length === 0 &&
            wantedPhotos.length > 0 && { photos: wantedPhotos }),
        ...(stored.term_ids.length === 0 &&
            wantedTerms.length > 0 && { term_ids: wantedTerms }),
    };
}

async function ensureTermsAndPhotos(
    container: Container,
    dishIds: ReadonlyMap<DishKey, string>,
    photos: Photos,
): Promise<void> {
    const termIds = await readTermIds(container);
    for (const dish of dishes) {
        const productId = dishIds.get(dish.key);
        if (productId === undefined) {
            continue;
        }
        const change = await findMissingParts(
            container,
            productId,
            dish,
            photos,
            termIds,
        );
        if (Object.keys(change).length > 0) {
            await saveDish(container).run({
                input: {
                    ...newAct(),
                    change,
                    productId,
                    version: await readLastVersionId(container, productId),
                },
            });
        }
    }
}

async function ensureCategoryPhotos(
    container: Container,
    photos: Photos,
): Promise<void> {
    const rows = await container
        .resolve(Modules.PRODUCT)
        .listProductCategories(
            { handle: categories.map(({ address }) => address) },
            { select: ['handle', 'id', 'metadata'], take: categories.length },
        );
    for (const { address, photo: key } of categories) {
        const row = rows.find(({ handle }) => handle === address);
        const photo = key && photos.get(key);
        if (row && photo && !row.metadata?.photo_id) {
            await updateProductCategoriesWorkflow(container).run({
                input: {
                    selector: { id: row.id },
                    update: {
                        metadata: {
                            ...row.metadata,
                            photo_address: photo.address,
                            photo_id: photo.photo_id,
                        },
                    },
                },
            });
        }
    }
}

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

export default async function loadDishDetails({
    container,
}: ExecArgs): Promise<void> {
    const dishIds = await readDishIds(container);
    const photos = await readPhotos(container);
    await ensureTermsAndPhotos(container, dishIds, photos);
    await ensureCategoryPhotos(container, photos);
    await ensureOffers(container, dishIds);
}
