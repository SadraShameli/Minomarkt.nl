import type {
    Context,
    MedusaContainer,
    WorkflowTransaction,
} from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { holdCatalogueLonger, withCatalogueLock } from '../../lib/locks.ts';
import { logAction } from '../access/log-action.ts';
import { ImportFile, type ImportRow, planImport } from './look-at-import.ts';
import { readDishChoices } from './read/read-dish-choices.ts';
import { readLastVersionId } from './read-version.ts';
import { saveDish } from './save-dish.ts';
import { saveDishChoices } from './save-dish-choices.ts';
import type { DishChoicesInput } from './schemas.ts';
import { setDishStock } from './set-dish-stock.ts';
import { asStaff, type CatalogueAct, CatalogueWork } from './staff-work.ts';
import { refuseOtherState } from './state-of.ts';

export const ImportDishesBody = ImportFile.extend({
    key: z.string().min(1),
});
export type ImportDishesBody = z.infer<typeof ImportDishesBody>;

export interface ImportDishesInput extends CatalogueAct {
    readonly file: string;
    readonly lookKey: string;
}

export interface ImportedDishes {
    readonly changed: number;
    readonly made: number;
}

const RowWork = {
    Choices: 'choices',
    Dish: 'dish',
    Stock: 'stock',
} as const;

type RowWork = (typeof RowWork)[keyof typeof RowWork];

const WORKFLOWS = {
    [RowWork.Choices]: saveDishChoices,
    [RowWork.Dish]: saveDish,
    [RowWork.Stock]: setDishStock,
} as const satisfies Readonly<Record<RowWork, unknown>>;

interface DoneWork {
    readonly transaction: WorkflowTransaction;
    readonly work: RowWork;
}

interface Undo {
    readonly context: Context;
    readonly done: readonly DoneWork[];
    readonly ownerId: string;
}

interface RowsToWrite {
    readonly act: CatalogueAct;
    readonly ownerId: string;
    readonly rows: readonly ImportRow[];
}

const planStep = createStep(
    'plan-dish-import',
    async ({ file, lookKey }: ImportDishesInput, { container }) => {
        const { look, rows } = await planImport(container, { file });
        refuseOtherState(look.key ?? '', lookKey);
        return new StepResponse({ rows });
    },
);

async function choicesWithGroups(
    scope: MedusaContainer,
    productId: string,
    groupIds: string[],
): Promise<{ state: string; wanted: DishChoicesInput }> {
    const { groups, state } = await readDishChoices(scope, productId);
    return {
        state,
        wanted: {
            choices: groups
                .filter(({ id }) => groupIds.includes(id))
                .flatMap(({ choices }) =>
                    choices.map(({ id, own }) => ({
                        available: own.available,
                        choice_id: id,
                        label: own.label,
                        price_cents: own.priceCents,
                    })),
                ),
            group_ids: groupIds,
        },
    };
}

async function undoWork(
    scope: MedusaContainer,
    { context, done, ownerId }: Undo,
): Promise<void> {
    const faults: unknown[] = [];
    for (const { transaction, work } of done.toReversed()) {
        try {
            await holdCatalogueLonger(scope, ownerId);
        } catch (fault) {
            faults.push(fault);
        }
        try {
            await WORKFLOWS[work](scope).cancel({
                context: { ...context, cancelingFromParentStep: true },
                transaction,
                transactionId: transaction.transactionId,
            });
        } catch (fault) {
            faults.push(fault);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'The import was not undone cleanly');
    }
}

const writeRows = createStep(
    'write-imported-dishes',
    async (
        { act, ownerId, rows }: RowsToWrite,
        { container, context, idempotencyKey },
    ) => {
        const done: DoneWork[] = [];
        const inside: Context = {
            ...context,
            parentStepIdempotencyKey: idempotencyKey,
            preventReleaseEvents: true,
        };
        const partOf = ({ number }: ImportRow, work: RowWork) => ({
            act: { ...act, key: `${act.key}:${number}:${work}` },
            context: {
                ...inside,
                transactionId: [idempotencyKey, number, work].join(':'),
            },
        });

        async function saveFields(row: ImportRow): Promise<string> {
            const { change, productId, version } = row;
            if (productId !== null && Object.keys(change).length === 0) {
                return productId;
            }
            const part = partOf(row, RowWork.Dish);
            const { result, transaction } = await saveDish(container).run({
                context: part.context,
                input: { ...part.act, change, productId, version },
            });
            done.push({ transaction, work: RowWork.Dish });
            return result.productId;
        }

        async function saveGroups(
            row: ImportRow,
            productId: string,
        ): Promise<void> {
            if (row.groupIds === null) {
                return;
            }
            const part = partOf(row, RowWork.Choices);
            const { transaction } = await saveDishChoices(container).run({
                context: part.context,
                input: {
                    ...part.act,
                    ...(await choicesWithGroups(
                        container,
                        productId,
                        row.groupIds,
                    )),
                    productId,
                },
            });
            done.push({ transaction, work: RowWork.Choices });
        }

        async function saveStock(
            row: ImportRow,
            productId: string,
        ): Promise<void> {
            if (row.stock === null) {
                return;
            }
            const part = partOf(row, RowWork.Stock);
            const version = await readLastVersionId(container, productId);
            const { transaction } = await setDishStock(container).run({
                context: part.context,
                input: {
                    ...part.act,
                    productId,
                    stock: {
                        number: row.stock.number,
                        seen_number: row.stock.seen,
                        version,
                    },
                },
            });
            done.push({ transaction, work: RowWork.Stock });
        }

        const undo: Undo = { context: inside, done, ownerId };
        try {
            for (const row of rows) {
                await holdCatalogueLonger(container, ownerId);
                const productId = await saveFields(row);
                await saveGroups(row, productId);
                await saveStock(row, productId);
            }
        } catch (error) {
            await undoWork(container, undo);
            throw error;
        }
        const made = rows.filter(({ productId }) => productId === null).length;
        const imported: ImportedDishes = {
            changed: rows.length - made,
            made,
        };
        return new StepResponse(imported, undo);
    },
    async (undo, { container }) => {
        if (undo) {
            await undoWork(container, undo);
        }
    },
);

export const importDishes = createWorkflow(
    'import-dishes',
    (input: ImportDishesInput) =>
        withCatalogueLock((ownerId) => {
            const { rows } = planStep(input);
            const imported = writeRows(
                transform({ input, ownerId, rows }, (data) => ({
                    act: {
                        actor: data.input.actor,
                        channel: data.input.channel,
                        key: data.input.key,
                    },
                    ownerId: data.ownerId,
                    rows: data.rows,
                })),
            );
            logAction(
                transform({ input }, (data) => ({
                    action: StaffAction.CatalogueEdit,
                    channel: data.input.channel,
                    details: { work: CatalogueWork.ImportDishes },
                    key: data.input.key,
                    person: data.input.actor,
                    result: ActionResult.Done,
                    subject: null,
                })),
            );
            return new WorkflowResponse(imported);
        }),
);

export function startImportingDishes(
    scope: MedusaContainer,
    person: StaffPerson,
    { file, key: lookKey }: ImportDishesBody,
): Promise<ImportedDishes> {
    return asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: null },
        async (act) => {
            const { result } = await importDishes(scope).run({
                input: { ...act, file, lookKey },
            });
            return result;
        },
    );
}
