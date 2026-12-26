import type { MedusaContainer } from '@medusajs/framework/types';
import {
    MedusaError,
    Modules,
    ProductStatus,
} from '@medusajs/framework/utils';
import type { AdminUpdateProductType } from '@medusajs/medusa/api/admin/products/validators';
import { problemText } from '@minomarkt/emails/lib/problem-texts';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';

import { readProblem, throwProblem } from '../../lib/problem.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { PACKAGES_MODULE } from '../../modules/packages/index.ts';
import type { PackagesService } from '../../modules/packages/service.ts';
import {
    asksAboutAllergens,
    requireDetails,
    requirePublishableDish,
    requirePublishablePackage,
} from './may-publish.ts';
import { refuseField } from './product-fields.ts';
import { readSubjects } from './subjects.ts';
import { readDishContent, readPackageContent } from './write-version.ts';

const OWN_FIELDS = [
    'images',
    'metadata',
    'option_ids',
    'sales_channels',
    'shipping_profile_id',
    'thumbnail',
    'variants',
] as const;

const FIELD_NAMES: Readonly<Record<string, string>> = {
    category_ids: 'een categorie',
    handle: 'een webadres',
    items: 'minstens één gerecht',
    price_cents: 'een prijs',
    vat_class: 'een btw-tarief',
};

const ALLERGENS_CHECKED = 'allergens_checked';

const PUBLISH_ELSEWHERE =
    'De allergenen van dit gerecht zijn nog niet gecontroleerd. Zet het gerecht online met de knop bij "Tonen". Daar kun je bevestigen dat klanten dit te lezen krijgen.';

export function sentenceOf(problem: ShopProblem): string {
    if (problem.code !== ProblemCode.DetailsMissing) {
        return problemText(problem);
    }
    const fields = problem.values.fields.map(({ field }) => field);
    if (fields.includes(ALLERGENS_CHECKED)) {
        return PUBLISH_ELSEWHERE;
    }
    const names = fields.flatMap((field) => FIELD_NAMES[field] ?? []);
    return names.length === 0
        ? problemText(problem)
        : `Dit kan nog niet op de site. Er ontbreekt nog: ${names.join(', ')}.`;
}

export async function withSentence<Result>(
    work: () => Promise<Result>,
): Promise<Result> {
    try {
        return await work();
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            throw error;
        }
        throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            sentenceOf(problem),
        );
    }
}

export async function requireChangeableProduct(
    scope: MedusaContainer,
    productId: string,
    change: AdminUpdateProductType,
): Promise<void> {
    const [found] = await readSubjects(scope, [productId]);
    if (!found) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
    for (const field of OWN_FIELDS) {
        if (change[field] !== undefined) {
            refuseField(field);
        }
    }
    const { type_id: typeId } = await scope
        .resolve(Modules.PRODUCT)
        .retrieveProduct(productId, { select: ['type_id'] });
    if (change.type_id !== undefined && change.type_id !== typeId) {
        refuseField('type_id');
    }
    if (found.subject === VersionSubject.Package) {
        const pack = await readPackageContent(scope, productId);
        if ((change.status ?? pack.status) === ProductStatus.PUBLISHED) {
            await requirePublishablePackage(
                scope,
                pack.items.map(({ product_id }) => product_id),
            );
        }
        return;
    }
    const before = await readDishContent(scope, productId);
    const after = {
        ...before,
        category_ids:
            change.categories?.map(({ id }) => id) ?? before.category_ids,
        handle: change.handle ?? before.handle,
        status: change.status ?? before.status,
    };
    requirePublishableDish(before, after);
    if (asksAboutAllergens(before, after)) {
        requireDetails([ALLERGENS_CHECKED]);
    }
}

export async function forgetPlannedMoment(
    scope: MedusaContainer,
    productId: string,
): Promise<void> {
    const dishes = scope.resolve<DishService>(DISH_MODULE);
    const packages = scope.resolve<PackagesService>(PACKAGES_MODULE);
    const planned = { product_id: productId, publish_at: { $ne: null } };
    const [ofDish, ofPackage] = await Promise.all([
        dishes.listDishDetails(planned, { select: ['id'] }),
        packages.listPackageDetails(planned, { select: ['id'] }),
    ]);
    await dishes.updateDishDetails(
        ofDish.map(({ id }) => ({ id, publish_at: null })),
    );
    await packages.updatePackageDetails(
        ofPackage.map(({ id }) => ({ id, publish_at: null })),
    );
}

export async function requireRemovableProduct(
    scope: MedusaContainer,
    productId: string,
): Promise<void> {
    const [found] = await readSubjects(scope, [productId]);
    if (!found) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
    const items = await scope
        .resolve<PackagesService>(PACKAGES_MODULE)
        .listPackageItems({ product_id: productId });
    const packageIds = [...new Set(items.map(({ package_id }) => package_id))];
    if (packageIds.length === 0) {
        return;
    }
    const packages = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { id: packageIds },
            { select: ['id', 'title'], take: packageIds.length },
        );
    if (packages.length > 0) {
        throwProblem(ProblemCode.StillUsed, {
            by: packages.map(({ id, title }) => ({ id, name: title })),
        });
    }
}
