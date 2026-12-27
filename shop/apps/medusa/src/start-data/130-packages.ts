import type { ExecArgs } from '@medusajs/framework/types';
import { Modules, ProductStatus } from '@medusajs/framework/utils';
import {
    type DishKey,
    PublishState,
} from '@minomarkt/infra/start-data/data/dishes';
import {
    type Package,
    packages,
} from '@minomarkt/infra/start-data/data/packages';
import type { PhotoKey } from '@minomarkt/infra/start-data/data/photos';
import type { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import { PriceRule } from '@minomarkt/shared/values/catalogue';

import { readLastVersionId } from '../workflows/catalogue/read-version';
import { savePackage } from '../workflows/catalogue/save-package';
import type { PackageChange } from '../workflows/catalogue/schemas';
import { readPackageContent } from '../workflows/catalogue/write-version';
import {
    dateOf,
    type KnownPhoto,
    newAct,
    readDishIds,
    readPhotos,
} from './example-shop';

type Container = ExecArgs['container'];
type Photos = ReadonlyMap<PhotoKey, KnownPhoto>;

const HUNDREDTHS = 100;

const STATES = {
    [PublishState.Draft]: ProductStatus.DRAFT,
    [PublishState.Published]: ProductStatus.PUBLISHED,
} as const satisfies Record<PublishState, ProductStatus>;

function describePrice({ price }: Package): PackagePrice {
    return price.rule === PriceRule.Percent
        ? {
              percentHundredths: Math.round(price.percent * HUNDREDTHS),
              rule: price.rule,
          }
        : price;
}

function describePhotos(
    { photo, squarePhoto }: Package,
    photos: Photos,
): Pick<PackageChange, 'photos' | 'square_photo'> {
    const wide = photos.get(photo);
    const square = squarePhoto && photos.get(squarePhoto);
    return {
        photos: wide ? [wide] : [],
        square_photo: square
            ? { address: square.address, photo_id: square.photo_id }
            : null,
    };
}

function describePackage(
    one: Package,
    dishIds: ReadonlyMap<DishKey, string>,
): PackageChange {
    return {
        description: one.description,
        handle: one.address,
        items: one.items.map(({ amount, dish }) => {
            const id = dishIds.get(dish);
            if (id === undefined) {
                throw new Error(`There is no dish ${dish} for ${one.name}`);
            }
            return { amount, product_id: id };
        }),
        position: packages.findIndex(({ key }) => key === one.key),
        price: describePrice(one),
        publish_at: one.publishAt && dateOf(one.publishAt).toISOString(),
        search_description: one.searchDescription || null,
        search_title: one.searchTitle || null,
        status: STATES[one.state],
        subtitle: one.subtitle,
        title: one.name,
    };
}

async function addPhotos(
    container: Container,
    productId: string,
    change: ReturnType<typeof describePhotos>,
): Promise<void> {
    const { photos } = await readPackageContent(container, productId);
    if (photos.length === 0 && change.photos?.length) {
        await savePackage(container).run({
            input: {
                ...newAct(),
                change,
                productId,
                version: await readLastVersionId(container, productId),
            },
        });
    }
}

export default async function loadPackages({
    container,
}: ExecArgs): Promise<void> {
    const dishIds = await readDishIds(container);
    const photos = await readPhotos(container);
    const products = await container
        .resolve(Modules.PRODUCT)
        .listProducts(
            { handle: packages.map(({ address }) => address) },
            { select: ['handle', 'id'], take: packages.length },
        );
    for (const one of packages) {
        const known = products.find(({ handle }) => handle === one.address);
        const shown = describePhotos(one, photos);
        if (known) {
            await addPhotos(container, known.id, shown);
            continue;
        }
        await savePackage(container).run({
            input: {
                ...newAct(),
                change: { ...describePackage(one, dishIds), ...shown },
                productId: null,
                version: null,
            },
        });
    }
}
