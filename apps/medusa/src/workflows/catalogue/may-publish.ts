import type { MedusaContainer, ProductDTO } from '@medusajs/framework/types';
import { Modules, ProductStatus } from '@medusajs/framework/utils';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';

import { throwProblem } from '~/lib/problem';

import type { DishVersion, VersionContent } from './write-version.ts';

export const ONLINE: ProductDTO['status'] = ProductStatus.PUBLISHED;

export const UNCHECKED_ALLERGENS =
    'De allergenen van dit gerecht zijn nog niet gecontroleerd. Klanten lezen dan dat ze niet zijn gecontroleerd. Wil je het gerecht toch op de site zetten?';

type ForPublishing = Pick<
    DishVersion,
    'category_ids' | 'handle' | 'price_cents' | 'vat_class'
>;

function isPublished({ status }: Pick<VersionContent, 'status'>): boolean {
    return status === ProductStatus.PUBLISHED;
}

export function missingForPublishing(dish: ForPublishing): string[] {
    return [
        ...(dish.vat_class === null ? ['vat_class'] : []),
        ...(dish.price_cents === null ? ['price_cents'] : []),
        ...(dish.category_ids.length === 0 ? ['category_ids'] : []),
        ...(dish.handle === '' ? ['handle'] : []),
    ];
}

export function requireDetails(fields: readonly string[]): void {
    if (fields.length > 0) {
        throwProblem(ProblemCode.DetailsMissing, {
            fields: fields.map((field) => ({
                fault: DetailFault.Required,
                field,
            })),
        });
    }
}

export function requirePublishableDish(
    before: DishVersion,
    after: DishVersion,
): void {
    if (isPublished(after)) {
        const known = isPublished(before) ? missingForPublishing(before) : [];
        requireDetails(
            missingForPublishing(after).filter(
                (field) => !known.includes(field),
            ),
        );
    }
}

export async function requirePublishablePackage(
    scope: MedusaContainer,
    productIds: readonly string[],
): Promise<void> {
    requireDetails(productIds.length === 0 ? ['items'] : []);
    const dishes = await scope.resolve(Modules.PRODUCT).listProducts(
        { id: [...productIds] },
        {
            select: ['id', 'status', 'title'],
            take: productIds.length,
            withDeleted: true,
        },
    );
    for (const id of productIds) {
        const dish = dishes.find((one) => one.id === id);
        const named = { dish: { id, name: dish?.title ?? id } };
        if (!dish || dish.deleted_at) {
            throwProblem(ProblemCode.DishGone, named);
        }
        if (dish.status !== ONLINE) {
            throwProblem(ProblemCode.DishOff, named);
        }
    }
}

export function asksAboutAllergens(
    before: VersionContent,
    after: VersionContent,
): boolean {
    return (
        after.subject === VersionSubject.Dish &&
        !isPublished(before) &&
        isPublished(after) &&
        (after.details?.allergens_checked_at ?? null) === null
    );
}
