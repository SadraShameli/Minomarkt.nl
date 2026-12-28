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
import { amountText } from '@minomarkt/shared/amounts';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { allInOrder, readAhead } from '~/lib/do-each';
import { withCatalogueLock } from '~/lib/locks';
import { throwProblem } from '~/lib/problem';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import {
    askConfirmation,
    useConfirmation,
} from '~/modules/staff/access/confirm';

import { readDishVariantId, requireSubject } from './dish-variant';
import { findEndingOffers, planEndingOffers, removeOffers } from './end-offer';
import { makeProduct } from './make-product';
import { refuseField } from './product-fields';
import { requireSameVersion } from './read-version';
import {
    type Confirmed,
    DishChange,
    type NewDish,
    ReadVersion,
} from './schemas';
import {
    type CatalogueAct,
    CatalogueWork,
    logCatalogue,
    runAsStaff,
    staffIdOf,
} from './staff-work';
import { readSubjects } from './subjects';
import { type DishPlan, planDish, writeDish } from './write-dish';
import {
    type DishContent,
    readDishContent,
    writeVersion,
} from './write-version';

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
    dish: DishContent,
    { details, ...change }: DishChange,
): DishContent {
    return {
        ...dish,
        ...change,
        details: {
            ...dish.details,
            ...details,
        },
    };
}

export async function requireLinks(
    scope: MedusaContainer,
    productId: string,
    { details, term_ids }: DishChange,
): Promise<void> {
    const termIds = term_ids ?? [];
    const extras = [...new Set(details?.extras)];
    const [terms, found] = await Promise.all([
        termIds.length === 0
            ? []
            : scope
                  .resolve<DishService>(DISH_MODULE)
                  .listDishTerms({ id: termIds }, { select: ['id'] }),
        readSubjects(scope, extras),
    ]);
    if (terms.length !== termIds.length) {
        refuseField('term_ids');
    }
    if (extras.includes(productId)) {
        refuseField('details.extras');
    }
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
            input: { change, productId: known, version },
            productId,
        }: { input: SaveDishInput; productId: string },
        { container },
    ) => {
        const reading = readAhead(readDishContent(container, productId));
        await allInOrder([
            requireSubject(container, productId, VersionSubject.Dish),
            known === null
                ? null
                : requireSameVersion(container, productId, version),
            requireLinks(container, productId, change),
        ]);
        const before = await reading;
        const plan: DishPlan = await planDish(
            container,
            productId,
            before,
            withChange(before, change),
        );
        return new StepResponse({
            isPreorderWithoutStock:
                plan.details.preorder_day !== null &&
                (await isUnlimited(container, productId)),
            plan,
        });
    },
);

export const saveDish = createWorkflow('save-dish', (input: SaveDishInput) =>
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
                data.input.productId === null || data.plan.fields.length > 0,
        ).then(() => {
            logCatalogue(CatalogueWork.SaveDish, input, {
                fields: plan.fields,
                subject: productId,
                versionIds: madeIds,
            });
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

export async function linesBeforeSaving(
    scope: MedusaContainer,
    { change, productId }: SaveQuestion,
): Promise<string[]> {
    const ending = await findEndingOffers(scope, productId, change.price_cents);
    return ending.map(
        ({ cents, list }) =>
            `De aanbieding “${list.title}” van ${amountText(cents)} stopt, want de nieuwe prijs is niet hoger.`,
    );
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
    return runAsStaff(scope, person, { subject: productId }, async (act) => {
        await requireSubject(scope, productId, VersionSubject.Dish);
        if (!('confirmation' in body)) {
            await askFirst(scope, person, question);
        }
        return saveDish(scope).run({ input: { ...act, ...question } });
    });
}

export function startMakingDish(
    scope: MedusaContainer,
    person: StaffPerson,
    change: NewDish,
): Promise<SavedDish> {
    return runAsStaff(scope, person, { subject: null }, (act) =>
        saveDish(scope).run({
            input: { ...act, change, productId: null, version: null },
        }),
    );
}
