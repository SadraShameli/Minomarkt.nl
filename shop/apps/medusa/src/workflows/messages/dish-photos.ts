import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import { z } from 'zod';

const PhotoNumber = z.object({ photo_id: z.coerce.string() });

export async function readDishPhotos(
    scope: MedusaContainer,
    dishIds: readonly string[],
): Promise<ReadonlyMap<string, Photo>> {
    const ids = [...new Set(dishIds)];
    const products = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { id: ids },
            { relations: ['images'], select: ['id'], take: ids.length },
        );
    return new Map(
        products.flatMap(({ id, images }) => {
            const [first] = images.toSorted(
                (one, other) => one.rank - other.rank,
            );
            if (!first) {
                return [];
            }
            const number = PhotoNumber.safeParse(first.metadata);
            const photo: Photo = {
                address: first.url,
                alternativeText: '',
                id: number.data?.photo_id ?? first.id,
            };
            return [[id, photo] as const];
        }),
    );
}
