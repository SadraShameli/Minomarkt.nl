import type { MedusaContainer } from '@medusajs/framework/types';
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
import { z } from 'zod';

import { allInOrder, readAhead } from '~/lib/do-each';
import { PACKAGE_TYPE } from '~/lib/hidden-products';
import { withCatalogueLock } from '~/lib/locks';

import { requireSubject } from './dish-variant';
import { makeProduct } from './make-product';
import { refuseField } from './product-fields';
import { requireSameVersion } from './read-version';
import { PackageChange, ReadVersion } from './schemas';
import {
    type CatalogueAct,
    CatalogueWork,
    logCatalogue,
    runAsStaff,
    staffIdOf,
} from './staff-work';
import { readSubjects } from './subjects';
import { type PackagePlan, planPackage, writePackage } from './write-package';
import {
    type PackageContent,
    readPackageContent,
    writeVersion,
} from './write-version';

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
        case PriceRule.Sum: {
            return 0;
        }
        case PriceRule.Percent: {
            return price.percentHundredths;
        }
        case PriceRule.FixedDiscount: {
            return price.discountCents;
        }
        case PriceRule.FixedPrice: {
            return price.priceCents;
        }
    }
}

export function withPackageChange(
    before: PackageContent,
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
): PackageContent {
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

const planPackageChange = createStep(
    'plan-package-change',
    async (
        {
            input: { change, productId: known, version },
            productId,
        }: { input: SavePackageInput; productId: string },
        { container },
    ) => {
        const reading = readAhead(readPackageContent(container, productId));
        await allInOrder([
            requireSubject(container, productId, VersionSubject.Package),
            known === null
                ? null
                : requireSameVersion(container, productId, version),
            requireDishes(container, change),
        ]);
        const before = await reading;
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
            ).then(() =>
                makeProduct(
                    transform({ input }, ({ input: { change } }) => ({
                        handle: change.handle,
                        title: change.title ?? '',
                        type: PACKAGE_TYPE,
                    })),
                ),
            );
            const productId = transform(
                { input, madeId },
                (data): string => data.input.productId ?? data.madeId ?? '',
            );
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
                logCatalogue(CatalogueWork.SavePackage, input, {
                    fields: plan.fields,
                    subject: productId,
                    versionIds: madeIds,
                });
            });
            return new WorkflowResponse(
                transform({ plan, productId }, (data): SavedPackage => ({
                    fields: data.plan.fields,
                    productId: data.productId,
                })),
            );
        }),
);

function startSaving(
    scope: MedusaContainer,
    person: StaffPerson,
    question: Pick<SavePackageInput, 'change' | 'productId' | 'version'>,
): Promise<SavedPackage> {
    return runAsStaff(scope, person, { subject: question.productId }, (act) =>
        savePackage(scope).run({
            input: { ...act, ...question },
        }),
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
