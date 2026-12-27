import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules, ProductStatus } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { amountText } from '@minomarkt/shared/amounts';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { withCatalogueLock } from '~/lib/locks';
import { throwProblem } from '~/lib/problem';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import {
    askConfirmation,
    useConfirmation,
} from '~/modules/staff/access/confirm';
import { logAction } from '../access/log-action.ts';
import { readDishVariantId, requireSubject } from './dish-variant.ts';
import {
    findEndingOffers,
    planEndingOffers,
    removeOffers,
} from './end-offer.ts';
import { makeProduct } from './make-product.ts';
import { asksAboutAllergens, UNCHECKED_ALLERGENS } from './may-publish.ts';
import { refuseField } from './product-fields.ts';
import { requireSameVersion } from './read-version.ts';
import {
    type Confirmed,
    DishChange,
    type NewDish,
    ReadVersion,
} from './schemas.ts';
import {
    asStaff,
    type CatalogueAct,
    CatalogueWork,
    staffIdOf,
} from './staff-work.ts';
import { readSubjects } from './subjects.ts';
import {
    type DishPlan,
    ensureDishDetails,
    planDish,
    writeDish,
} from './write-dish.ts';
import {
    type DishVersion,
    readDishContent,
    writeVersion,
} from './write-version.ts';

export interface SaveDishInput extends CatalogueAct {
    readonly change: DishChange;
    readonly productId: string | null;
    readonly version: string | null;
}

export interface SavedDish {
    readonly fields: readonly string[];
    readonly isPreorderWithoutStock: boolean;
    readonly productId: string;
}

export const SaveDishBody = z.strictObject({
    change: DishChange,
    version: ReadVersion,
});
export type SaveDishBody = Confirmed | z.infer<typeof SaveDishBody>;

const SaveQuestion = z.object({
    change: DishChange,
    productId: z.string(),
    version: ReadVersion,
});

type SaveQuestion = z.infer<typeof SaveQuestion>;

export function withChange(
    dish: DishVersion,
    { allergens_checked, details, ...change }: DishChange,
    person: string | null,
): DishVersion {
    if (!dish.details) {
        throw new Error('A dish is changed without its details.');
    }
    return {
        ...dish,
        ...change,
        details: {
            ...dish.details,
            ...details,
            ...(allergens_checked === undefined
                ? {}
                : {
                      allergens_checked_at: allergens_checked
                          ? new Date().toISOString()
                          : null,
                      allergens_checked_by: allergens_checked ? person : null,
                  }),
        },
    };
}

export async function requireLinks(
    scope: MedusaContainer,
    productId: string,
    { details, term_ids }: DishChange,
): Promise<void> {
    if (term_ids && term_ids.length > 0) {
        const terms = await scope
            .resolve<DishService>(DISH_MODULE)
            .listDishTerms({ id: term_ids }, { select: ['id'] });
        if (terms.length !== term_ids.length) {
            refuseField('term_ids');
        }
    }
    const extras = [...new Set(details?.extras)];
    if (extras.includes(productId)) {
        refuseField('details.extras');
    }
    const found = await readSubjects(scope, extras);
    const dishes = found.filter(
        ({ subject }) => subject === VersionSubject.Dish,
    );
    if (dishes.length !== extras.length) {
        throwProblem(ProblemCode.NotFound, {});
    }
}

async function isUnlimited(
    scope: MedusaContainer,
    productId: string,
): Promise<boolean> {
    const variant = await scope
        .resolve(Modules.PRODUCT)
        .retrieveProductVariant(await readDishVariantId(scope, productId), {
            select: ['manage_inventory'],
        });
    return !variant.manage_inventory;
}

const planDishChange = createStep(
    'plan-dish-change',
    async (
        {
            input: { actor, change, productId: known, version },
            productId,
        }: { input: SaveDishInput; productId: string },
        { container },
    ) => {
        await requireSubject(container, productId, VersionSubject.Dish);
        if (known !== null) {
            await requireSameVersion(container, productId, version);
        }
        await requireLinks(container, productId, change);
        const before = await readDishContent(container, productId);
        const plan: DishPlan = await planDish(
            container,
            productId,
            before,
            withChange(before, change, staffIdOf(actor)),
        );
        return new StepResponse({
            isPreorderWithoutStock:
                plan.details.preorder_day !== null &&
                (await isUnlimited(container, productId)),
            plan,
        });
    },
);

export const saveDish = createWorkflow(
    'save-dish',
    (input: SaveDishInput) =>
        withCatalogueLock(() => {
            const madeId = when(
                'new-dish',
                { input },
                (data) => data.input.productId === null,
            ).then(() =>
                makeProduct(
                    transform({ input }, ({ input: { change } }) => ({
                        handle: change.handle,
                        title: change.title ?? '',
                    })),
                ),
            );
            const productId = transform(
                { input, madeId },
                (data): string => data.input.productId ?? data.madeId ?? '',
            );
            ensureDishDetails({ productId });
            const { isPreorderWithoutStock, plan } = planDishChange({
                input,
                productId,
            });
            removeOffers(
                planEndingOffers(
                    transform({ input, productId }, (data) => ({
                        priceCents: data.input.change.price_cents,
                        productId: data.productId,
                    })),
                ),
            );
            writeDish(plan);
            const madeIds = writeVersion(
                transform({ input, productId }, (data) => ({
                    person: staffIdOf(data.input.actor),
                    productIds: [data.productId],
                })),
            );
            when(
                'dish-changed',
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
                            work: CatalogueWork.SaveDish,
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
                    { isPreorderWithoutStock, plan, productId },
                    (data): SavedDish => ({
                        fields: data.plan.fields,
                        isPreorderWithoutStock: data.isPreorderWithoutStock,
                        productId: data.productId,
                    }),
                ),
            );
        }),
);

async function readQuestion(
    scope: MedusaContainer,
    person: StaffPerson,
    productId: string,
    body: SaveDishBody,
): Promise<SaveQuestion> {
    if (!('confirmation' in body)) {
        return { ...body, productId };
    }
    const question = SaveQuestion.parse(
        await useConfirmation(scope, person, body.confirmation, {
            action: StaffAction.CatalogueEdit,
            channel: Channel.Dashboard,
        }),
    );
    return question.productId === productId
        ? question
        : throwProblem(ProblemCode.NotFound, {});
}

async function allergenLines(
    scope: MedusaContainer,
    { change, productId }: SaveQuestion,
): Promise<string[]> {
    const dish = await readDishContent(scope, productId);
    const isChecked =
        change.allergens_checked ??
        (dish.details?.allergens_checked_at ?? null) !== null;
    const status = change.details?.publish_at
        ? ProductStatus.PUBLISHED
        : (change.status ?? dish.status);
    return !isChecked && asksAboutAllergens(dish, { ...dish, status })
        ? [UNCHECKED_ALLERGENS]
        : [];
}

async function offerLines(
    scope: MedusaContainer,
    { change, productId }: SaveQuestion,
): Promise<string[]> {
    const ending = await findEndingOffers(
        scope,
        productId,
        change.price_cents,
    );
    return ending.map(
        ({ cents, list }) =>
            `De aanbieding “${list.title}” van ${amountText(cents)} stopt, want de nieuwe prijs is niet hoger.`,
    );
}

export async function linesBeforeSaving(
    scope: MedusaContainer,
    question: SaveQuestion,
): Promise<string[]> {
    return [
        ...(await allergenLines(scope, question)),
        ...(await offerLines(scope, question)),
    ];
}

async function askFirst(
    scope: MedusaContainer,
    person: StaffPerson,
    question: SaveQuestion,
): Promise<void> {
    const lines = await linesBeforeSaving(scope, question);
    if (lines.length > 0) {
        await askConfirmation(
            scope,
            person,
            StaffAction.CatalogueEdit,
            question,
            lines,
            { subject: question.productId },
        );
    }
}

export async function startSavingDish(
    scope: MedusaContainer,
    person: StaffPerson,
    productId: string,
    body: SaveDishBody,
): Promise<SavedDish> {
    const question = await readQuestion(scope, person, productId, body);
    return asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: productId },
        async (act) => {
            await requireSubject(scope, productId, VersionSubject.Dish);
            if (!('confirmation' in body)) {
                await askFirst(scope, person, question);
            }
            const { result } = await saveDish(scope).run({
                input: { ...act, ...question },
            });
            return result;
        },
    );
}

export function startMakingDish(
    scope: MedusaContainer,
    person: StaffPerson,
    change: NewDish,
): Promise<SavedDish> {
    return asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: null },
        async (act) => {
            const { result } = await saveDish(scope).run({
                input: { ...act, change, productId: null, version: null },
            });
            return result;
        },
    );
}
