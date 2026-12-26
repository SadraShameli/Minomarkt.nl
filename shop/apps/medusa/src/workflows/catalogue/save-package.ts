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
import type { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { PriceRule, VersionSubject } from '@minomarkt/shared/values/catalogue';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { PACKAGE_TYPE } from '../../lib/hidden-products.ts';
import { withCatalogueLock } from '../../lib/locks.ts';
import { logAction } from '../access/log-action.ts';
import { requireSubject } from './dish-variant.ts';
import { makeProduct } from './make-product.ts';
import { refuseField } from './product-fields.ts';
import { requireSameVersion } from './read-version.ts';
import { PackageChange, ReadVersion } from './schemas.ts';
import {
    asStaff,
    type CatalogueAct,
    CatalogueWork,
    staffIdOf,
} from './staff-work.ts';
import { readSubjects } from './subjects.ts';
import {
    ensurePackageDetails,
    type PackagePlan,
    planPackage,
    writePackage,
} from './write-package.ts';
import {
    type PackageVersion,
    readPackageContent,
    writeVersion,
} from './write-version.ts';

export const NewPackage = PackageChange.omit({ status: true }).required({
    items: true,
    title: true,
});
export type NewPackage = z.infer<typeof NewPackage>;

export const SavePackageBody = z.strictObject({
    change: PackageChange,
    version: ReadVersion,
});
export type SavePackageBody = z.infer<typeof SavePackageBody>;

export interface SavePackageInput extends CatalogueAct {
    readonly change: PackageChange;
    readonly productId: string | null;
    readonly version: string | null;
}

export interface SavedPackage {
    readonly fields: readonly string[];
    readonly productId: string;
}

function storedValueOf(price: PackagePrice): number {
    switch (price.rule) {
        case PriceRule.Sum:
            return 0;
        case PriceRule.Percent:
            return price.percentHundredths;
        case PriceRule.FixedDiscount:
            return price.discountCents;
        case PriceRule.FixedPrice:
            return price.priceCents;
    }
}

export function withPackageChange(
    before: PackageVersion,
    {
        description,
        handle,
        items,
        photos,
        price,
        status,
        title,
        ...details
    }: PackageChange,
): PackageVersion {
    if (!before.details) {
        throw new Error('A package is changed without its details.');
    }
    return {
        ...before,
        ...(description !== undefined && { description }),
        ...(handle !== undefined && { handle }),
        ...(photos !== undefined && { photos }),
        ...(status !== undefined && { status }),
        ...(title !== undefined && { title }),
        details: {
            ...before.details,
            ...details,
            ...(price !== undefined && {
                price_rule: price.rule,
                value: storedValueOf(price),
            }),
        },
        items:
            items?.map((item, position) => ({ ...item, position })) ??
            before.items,
    };
}

async function requireDishes(
    scope: MedusaContainer,
    { items }: PackageChange,
): Promise<void> {
    if (items === undefined) {
        return;
    }
    const ids = [...new Set(items.map(({ product_id }) => product_id))];
    const found = await readSubjects(scope, ids);
    const dishes = found.filter(
        ({ subject }) => subject === VersionSubject.Dish,
    );
    if (dishes.length !== ids.length) {
        refuseField('items');
    }
}

const ensurePackageType = createStep(
    'ensure-package-type',
    async (_input: object, { container }) => {
        const products = container.resolve(Modules.PRODUCT);
        const [known] = await products.listProductTypes(
            { value: PACKAGE_TYPE },
            { select: ['id'], take: 1 },
        );
        if (known) {
            return new StepResponse(known.id, null);
        }
        const made = await products.createProductTypes({
            value: PACKAGE_TYPE,
        });
        return new StepResponse(made.id, made.id);
    },
    async (madeId, { container }) => {
        if (madeId) {
            await container
                .resolve(Modules.PRODUCT)
                .deleteProductTypes([madeId]);
        }
    },
);

const planPackageChange = createStep(
    'plan-package-change',
    async (
        {
            input: { change, productId: known, version },
            productId,
        }: { input: SavePackageInput; productId: string },
        { container },
    ) => {
        await requireSubject(container, productId, VersionSubject.Package);
        if (known !== null) {
            await requireSameVersion(container, productId, version);
        }
        await requireDishes(container, change);
        const before = await readPackageContent(container, productId);
        const plan: PackagePlan = await planPackage(
            container,
            productId,
            before,
            withPackageChange(before, change),
        );
        return new StepResponse(plan);
    },
);

export const savePackage = createWorkflow(
    'save-package',
    (input: SavePackageInput) =>
        withCatalogueLock(() => {
            const madeId = when(
                'new-package',
                { input },
                (data) => data.input.productId === null,
            ).then(() => {
                const typeId = ensurePackageType({});
                return makeProduct(
                    transform({ input, typeId }, (data) => ({
                        handle: data.input.change.handle,
                        title: data.input.change.title ?? '',
                        type_id: data.typeId,
                    })),
                );
            });
            const productId = transform(
                { input, madeId },
                (data): string => data.input.productId ?? data.madeId ?? '',
            );
            ensurePackageDetails({ productId });
            const plan = planPackageChange({ input, productId });
            writePackage(plan);
            const madeIds = writeVersion(
                transform({ input, productId }, (data) => ({
                    person: staffIdOf(data.input.actor),
                    productIds: [data.productId],
                })),
            );
            when(
                'package-changed',
                { input, plan },
                (data) =>
                    data.input.productId === null ||
                    data.plan.fields.length > 0,
            ).then(() => {
                logAction(
                    transform({ input, madeIds, plan, productId }, (data) => ({
                        action: StaffAction.CatalogueEdit,
                        channel: data.input.channel,
                        details: {
                            fields: [...data.plan.fields],
                            versionId: data.madeIds[0],
                            work: CatalogueWork.SavePackage,
                        },
                        key: data.input.key,
                        person: data.input.actor,
                        result: ActionResult.Done,
                        subject: data.productId,
                    })),
                );
            });
            return new WorkflowResponse(
                transform(
                    { plan, productId },
                    (data): SavedPackage => ({
                        fields: data.plan.fields,
                        productId: data.productId,
                    }),
                ),
            );
        }),
);

function startSaving(
    scope: MedusaContainer,
    person: StaffPerson,
    question: Pick<SavePackageInput, 'change' | 'productId' | 'version'>,
): Promise<SavedPackage> {
    return asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: question.productId },
        async (act) => {
            const { result } = await savePackage(scope).run({
                input: { ...act, ...question },
            });
            return result;
        },
    );
}

export function startSavingPackage(
    scope: MedusaContainer,
    person: StaffPerson,
    productId: string,
    body: SavePackageBody,
): Promise<SavedPackage> {
    return startSaving(scope, person, { ...body, productId });
}

export function startMakingPackage(
    scope: MedusaContainer,
    person: StaffPerson,
    change: NewPackage,
): Promise<SavedPackage> {
    return startSaving(scope, person, {
        change,
        productId: null,
        version: null,
    });
}
