import { isDeepStrictEqual } from 'node:util';

import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    emitEventStep,
    updateProductsWorkflow,
} from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { doEachTogether, settleTogether } from '~/lib/do-each';
import { PACKAGES_MODULE } from '~/modules/packages/index';
import type { PackagesService } from '~/modules/packages/service';
import { changeCategoryMetadata } from '~/workflows/catalogue/category-metadata';
import { GIVES_WAY } from '~/workflows/catalogue/subjects';
import { writeVersion } from '~/workflows/catalogue/write-version';
import { VERSION_FOLLOWS } from '~/workflows/hooks/products';
import { saveSettings } from '~/workflows/settings/save-settings';

import {
    findPhoto,
    type PhotoSetting,
    type ProductWithPhoto,
} from './photo-use';

export interface ReplacePhotoInput {
    readonly person: StaffPerson;
    readonly photo: Photo;
}

interface PhotoOfCategory {
    readonly id: string;
    readonly photo_address: string | null;
}

interface PhotoOfPackage {
    readonly address: string;
    readonly id: string;
}

const OldAddress = z.string().nullable().catch(null);

async function writePhotos(
    scope: MedusaContainer,
    categories: readonly PhotoOfCategory[],
): Promise<void> {
    await doEachTogether(categories, ({ id, photo_address }) =>
        changeCategoryMetadata(scope, id, { photo_address }),
    );
}

function withoutGaps(facts: Readonly<Record<string, unknown>>) {
    return Object.fromEntries(
        Object.entries(facts).filter(([, value]) => value !== undefined),
    );
}

function changedProduct(
    { id, images, thumbnail }: ProductWithPhoto,
    { address, id: photoId, ...facts }: Photo,
) {
    const isThis = ({ metadata }: ProductWithPhoto['images'][number]) =>
        metadata?.photo_id === photoId;
    const wanted = images.map((image) =>
        isThis(image)
            ? {
                  ...image,
                  metadata: { ...image.metadata, ...withoutGaps(facts) },
                  url: address,
              }
            : image,
    );
    const [first] = images;
    const isOnThumbnail =
        (first !== undefined && isThis(first)) ||
        images.some((image) => isThis(image) && image.url === thumbnail);
    const wantedThumbnail = isOnThumbnail ? address : thumbnail;
    return isDeepStrictEqual(images, wanted) && thumbnail === wantedThumbnail
        ? []
        : [
              {
                  id,
                  images: wanted.map(({ id: imageId, metadata, url }) => ({
                      id: imageId,
                      metadata: metadata ?? undefined,
                      url,
                  })),
                  thumbnail: wantedThumbnail,
              },
          ];
}

const findPhotoStep = createStep(
    'find-photo',
    async ({ photo }: ReplacePhotoInput, { container }) => {
        const { categories, packages, products, settings } = await findPhoto(
            container,
            photo.id,
        );
        return new StepResponse({
            categories: categories
                .filter(
                    ({ metadata }) => metadata?.photo_address !== photo.address,
                )
                .map(({ id }) => ({ id, photo_address: photo.address })),
            packages: packages.filter(
                ({ address }) => address !== photo.address,
            ),
            products: products.flatMap((product) =>
                changedProduct(product, photo),
            ),
            settings: settings.filter(
                (setting) => !isDeepStrictEqual(setting.photo, photo),
            ),
        });
    },
);

const keepImagesStep = createStep(
    'keep-images-of-products',
    async (productIds: readonly string[], { container }) => {
        const products = await container
            .resolve(Modules.PRODUCT)
            .listProducts(
                { id: [...productIds] },
                { relations: ['images'], take: productIds.length },
            );
        return new StepResponse(
            productIds.length,
            products.map(({ id, images, thumbnail }) => ({
                id,
                images: images
                    .toSorted((one, other) => one.rank - other.rank)
                    .map(({ id: imageId, metadata, url }) => ({
                        id: imageId,
                        metadata: metadata ?? undefined,
                        url,
                    })),
                thumbnail,
            })),
        );
    },
    async (before, { container }) => {
        const service = container.resolve(Modules.PRODUCT);
        await doEachTogether(before ?? [], ({ id, images, thumbnail }) =>
            service.updateProducts(id, { images, thumbnail }),
        );
    },
);

const writeCategoriesStep = createStep(
    'write-photo-of-categories',
    async (categories: readonly PhotoOfCategory[], { container }) => {
        const { faults, results: done } = await settleTogether(
            categories,
            async ({ id, photo_address }): Promise<PhotoOfCategory> => {
                const before = await changeCategoryMetadata(container, id, {
                    photo_address,
                });
                return {
                    id,
                    photo_address: OldAddress.parse(before?.photo_address),
                };
            },
        );
        if (faults.length > 0) {
            await writePhotos(container, done);
            throw new AggregateError(faults, 'Not every photo was replaced');
        }
        return new StepResponse(
            categories.map(({ id }) => id),
            done,
        );
    },
    async (done, { container }) => {
        await writePhotos(container, done ?? []);
    },
);

const writePackagesStep = createStep(
    'write-photo-of-packages',
    async (
        {
            packages,
            photo,
        }: { packages: readonly PhotoOfPackage[]; photo: Photo },
        { container },
    ) => {
        const squares = (address: (one: PhotoOfPackage) => string) =>
            packages.map((one) => ({
                id: one.id,
                square_photo: { address: address(one), photo_id: photo.id },
            }));
        await container
            .resolve<PackagesService>(PACKAGES_MODULE)
            .updatePackageDetails(squares(() => photo.address));
        return new StepResponse(
            packages.length,
            squares(({ address }) => address),
        );
    },
    async (before, { container }) => {
        if (before) {
            await container
                .resolve<PackagesService>(PACKAGES_MODULE)
                .updatePackageDetails(before);
        }
    },
);

function changeOf(
    { photo, person }: ReplacePhotoInput,
    settings: readonly PhotoSetting[],
    group: PhotoSetting['group'],
) {
    const setting = settings.find((one) => one.group === group);
    return {
        channel: Channel.Dashboard,
        content: setting ? { [setting.field]: photo } : {},
        encryptedKeys: {},
        group,
        person,
        version: setting?.version ?? null,
    };
}

function isIn(
    settings: readonly PhotoSetting[],
    group: PhotoSetting['group'],
): boolean {
    return settings.some((setting) => setting.group === group);
}

export const replacePhoto = createWorkflow(
    'replace-photo',
    (input: ReplacePhotoInput) => {
        const found = findPhotoStep(input);

        when({ found }, ({ found: { packages } }) => packages.length > 0).then(
            () => {
                writePackagesStep({
                    packages: found.packages,
                    photo: input.photo,
                });
            },
        );
        when({ found }, ({ found: { products } }) => products.length > 0).then(
            () => {
                keepImagesStep(
                    transform({ found }, ({ found: { products } }) =>
                        products.map(({ id }) => id),
                    ),
                );
                updateProductsWorkflow.runAsStep({
                    input: {
                        additional_data: VERSION_FOLLOWS,
                        products: found.products,
                    },
                });
            },
        );
        const productIds = transform({ found }, ({ found: all }) => [
            ...new Set([
                ...all.products.map(({ id }) => id),
                ...all.packages.map(({ productId }) => productId),
            ]),
        ]);
        when({ productIds }, ({ productIds: ids }) => ids.length > 0).then(
            () => {
                writeVersion({ person: input.person.id, productIds });
            },
        );
        when(
            { found },
            ({ found: { categories } }) => categories.length > 0,
        ).then(() => {
            const categoryIds = writeCategoriesStep(found.categories);
            emitEventStep({
                data: { categoryIds, dishIds: [], packageIds: [] },
                eventName: ShopEvent.DishChanged,
                options: GIVES_WAY,
            });
        });
        when({ found }, ({ found: { settings } }) =>
            isIn(settings, SettingGroup.Company),
        ).then(() => {
            saveSettings
                .runAsStep({
                    input: transform({ found, input }, (all) =>
                        changeOf(
                            all.input,
                            all.found.settings,
                            SettingGroup.Company,
                        ),
                    ),
                })
                .config({ name: 'save-logo-of-company' });
        });
        when({ found }, ({ found: { settings } }) =>
            isIn(settings, SettingGroup.Restaurant),
        ).then(() => {
            saveSettings
                .runAsStep({
                    input: transform({ found, input }, (all) =>
                        changeOf(
                            all.input,
                            all.found.settings,
                            SettingGroup.Restaurant,
                        ),
                    ),
                })
                .config({ name: 'save-photo-of-restaurant' });
        });

        const changed = transform(
            { found },
            ({ found: { categories, packages, products, settings } }) =>
                categories.length +
                packages.length +
                products.length +
                settings.length,
        );
        return new WorkflowResponse({ changed });
    },
);
