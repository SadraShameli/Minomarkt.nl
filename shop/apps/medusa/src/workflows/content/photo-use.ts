import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { PACKAGES_MODULE } from '../../modules/packages/index.ts';
import type { PackagesService } from '../../modules/packages/service.ts';
import { readOwnerSettings } from '../settings/read/owner-settings.ts';

export const PhotoPlace = {
    Category: 'category',
    Company: 'company',
    Product: 'product',
    Restaurant: 'restaurant',
} as const;

export type PhotoPlace = (typeof PhotoPlace)[keyof typeof PhotoPlace];

export interface PhotoUse {
    readonly name: string;
    readonly place: PhotoPlace;
}

const Metadata = z
    .looseObject({ photo_id: z.coerce.string().nullish() })
    .nullable();

const StoredProduct = z.object({
    id: z.string(),
    images: z.array(
        z.object({
            id: z.string(),
            metadata: Metadata,
            rank: z.number(),
            url: z.string(),
        }),
    ),
    thumbnail: z.string().nullable(),
    title: z.string(),
});

const StoredCategory = z.object({
    id: z.string(),
    metadata: Metadata,
    name: z.string(),
});

export type ProductWithPhoto = z.infer<typeof StoredProduct>;
export type CategoryWithPhoto = z.infer<typeof StoredCategory>;

export interface PhotoSetting {
    readonly field: 'logo' | 'photo';
    readonly group:
        | typeof SettingGroup.Company
        | typeof SettingGroup.Restaurant;
    readonly photo: Photo;
    readonly version: string | null;
}

export interface FoundPhoto {
    readonly categories: readonly CategoryWithPhoto[];
    readonly packages: readonly {
        readonly address: string;
        readonly id: string;
        readonly name: string;
        readonly productId: string;
    }[];
    readonly products: readonly ProductWithPhoto[];
    readonly settings: readonly PhotoSetting[];
}

const SETTINGS = [
    { field: 'logo', group: SettingGroup.Company },
    { field: 'photo', group: SettingGroup.Restaurant },
] as const;

async function readProducts(scope: MedusaContainer) {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: [
                'id',
                'title',
                'thumbnail',
                'images.id',
                'images.metadata',
                'images.rank',
                'images.url',
            ],
        });
    return z.array(StoredProduct).parse(data);
}

async function readCategories(scope: MedusaContainer) {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product_category',
            fields: ['id', 'name', 'metadata'],
        });
    return z.array(StoredCategory).parse(data);
}

async function readPhotoSettings(
    scope: MedusaContainer,
): Promise<PhotoSetting[]> {
    const found = await Promise.all(
        SETTINGS.map(async ({ field, group }) => {
            const { content, version } = await readOwnerSettings(scope, group);
            const fields = z.record(z.string(), z.unknown()).parse(content);
            const photo = Photo.nullable().parse(fields[field]);
            return photo === null ? [] : [{ field, group, photo, version }];
        }),
    );
    return found.flat();
}

export async function findPhoto(
    scope: MedusaContainer,
    photoId: string,
): Promise<FoundPhoto> {
    const [products, categories, details, settings] = await Promise.all([
        readProducts(scope),
        readCategories(scope),
        scope
            .resolve<PackagesService>(PACKAGES_MODULE)
            .listPackageDetails(
                {},
                {
                    select: ['id', 'product_id', 'square_photo'],
                    take: null,
                },
            ),
        readPhotoSettings(scope),
    ]);
    const titles = new Map(products.map(({ id, title }) => [id, title]));
    return {
        categories: categories.filter(
            ({ metadata }) => metadata?.photo_id === photoId,
        ),
        packages: details.flatMap(({ id, product_id, square_photo: square }) =>
            square && String(square.photo_id) === photoId
                ? [
                      {
                          address: square.address,
                          id,
                          name: titles.get(product_id) ?? '',
                          productId: product_id,
                      },
                  ]
                : [],
        ),
        products: products
            .filter(({ images }) =>
                images.some(({ metadata }) => metadata?.photo_id === photoId),
            )
            .map((product) => ({
                ...product,
                images: product.images.toSorted(
                    (one, other) => one.rank - other.rank,
                ),
            })),
        settings: settings.filter(({ photo }) => photo.id === photoId),
    };
}

export async function readPhotoUse(
    scope: MedusaContainer,
    photoId: string,
): Promise<PhotoUse[]> {
    const { categories, packages, products, settings } = await findPhoto(
        scope,
        photoId,
    );
    const known = new Set(products.map(({ id }) => id));
    const others = packages.filter(({ productId }) => !known.has(productId));
    return [
        ...products.map(({ title }) => ({
            name: title,
            place: PhotoPlace.Product,
        })),
        ...others.map(({ name }) => ({ name, place: PhotoPlace.Product })),
        ...categories.map(({ name }) => ({
            name,
            place: PhotoPlace.Category,
        })),
        ...settings.map(({ group }) => ({
            name: '',
            place:
                group === SettingGroup.Company
                    ? PhotoPlace.Company
                    : PhotoPlace.Restaurant,
        })),
    ];
}
