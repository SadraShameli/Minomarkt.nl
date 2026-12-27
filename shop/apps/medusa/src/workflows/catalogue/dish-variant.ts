import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';

import { throwProblem } from '~/lib/problem';
import { CHOICES_MODULE } from '~/modules/choices/index';
import type { ChoicesService } from '~/modules/choices/service';
import { readSubjects } from './subjects.ts';

export async function requireSubject(
    scope: MedusaContainer,
    productId: string,
    wanted: VersionSubject,
): Promise<void> {
    const [found] = await readSubjects(scope, [productId]);
    if (found?.subject !== wanted) {
        throwProblem(ProblemCode.NotFound, {});
    }
}

export async function readDishVariantIds(
    scope: MedusaContainer,
    productIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
    const subjects = await readSubjects(scope, [...new Set(productIds)]);
    const dishIds = subjects
        .filter(({ subject }) => subject === VersionSubject.Dish)
        .map(({ productId }) => productId);
    if (dishIds.length === 0) {
        return new Map();
    }
    const [variants, choices] = await Promise.all([
        scope.resolve(Modules.PRODUCT).listProductVariants(
            { product_id: dishIds },
            {
                order: { created_at: 'ASC' },
                select: ['id', 'product_id'],
                take: null,
            },
        ),
        scope
            .resolve<ChoicesService>(CHOICES_MODULE)
            .listDishChoices(
                { product_id: dishIds },
                { select: ['id', 'variant_id'] },
            ),
    ]);
    const ofChoices = new Set(choices.map(({ variant_id }) => variant_id));
    const own = variants.filter(({ id }) => !ofChoices.has(id));
    return new Map(
        dishIds.flatMap((dishId) => {
            const variant = own.find(({ product_id }) => product_id === dishId);
            return variant ? [[dishId, variant.id] as const] : [];
        }),
    );
}

export async function readDishVariantId(
    scope: MedusaContainer,
    productId: string,
): Promise<string> {
    const variantIds = await readDishVariantIds(scope, [productId]);
    return (
        variantIds.get(productId) ?? throwProblem(ProblemCode.NotFound, {})
    );
}
