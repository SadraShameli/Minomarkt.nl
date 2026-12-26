import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';

import { throwProblem } from '../../lib/problem.ts';
import { CHOICES_MODULE } from '../../modules/choices/index.ts';
import type { ChoicesService } from '../../modules/choices/service.ts';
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

export async function readDishVariantId(
    scope: MedusaContainer,
    productId: string,
): Promise<string> {
    await requireSubject(scope, productId, VersionSubject.Dish);
    const [variants, choices] = await Promise.all([
        scope
            .resolve(Modules.PRODUCT)
            .listProductVariants(
                { product_id: productId },
                { order: { created_at: 'ASC' }, select: ['id'], take: null },
            ),
        scope
            .resolve<ChoicesService>(CHOICES_MODULE)
            .listDishChoices({ product_id: productId }),
    ]);
    const ofChoices = new Set(choices.map(({ variant_id }) => variant_id));
    const variant = variants.find(({ id }) => !ofChoices.has(id));
    return variant?.id ?? throwProblem(ProblemCode.NotFound, {});
}
