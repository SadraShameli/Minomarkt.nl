import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    ProductStatus,
} from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type {
    SavedDishes,
    SaveDishInput,
} from '@minomarkt/shared/shapes/own-dishes';
import type { ActorKind } from '@minomarkt/shared/values/people';

import { throwProblem } from '../../lib/problem.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { SavedDish } from '../../modules/people/models/saved-dish.ts';
import type { PeopleService } from '../../modules/people/service.ts';

type SavedRow = Pick<
    InferTypeOf<typeof SavedDish>,
    'created_at' | 'customer_id' | 'dish_id' | 'id'
>;
type SavedMoment = Pick<SavedRow, 'created_at' | 'id'>;

export interface SaveDishForCustomerInput {
    readonly actor: {
        readonly customerId: string;
        readonly kind: typeof ActorKind.Customer;
    };
    readonly wish: SaveDishInput;
}

interface Undo {
    readonly addedId?: string;
    readonly moved?: readonly SavedMoment[];
    readonly removed?: SavedRow;
}

interface Room {
    readonly at: Date;
    readonly moved: readonly SavedMoment[];
}

function justBefore(moment: Date): Date {
    return new Date(moment.getTime() - 1);
}

export function roomAt(
    rows: readonly SavedMoment[],
    position: number | null,
    now: Date,
): Room {
    const next = position === null ? undefined : rows[position];
    if (position === null || next === undefined) {
        const last = rows.at(-1)?.created_at;
        return {
            at:
                last !== undefined && last >= now
                    ? new Date(last.getTime() + 1)
                    : now,
            moved: [],
        };
    }
    const at = justBefore(next.created_at);
    const moved: SavedMoment[] = [];
    let border = at;
    for (const { created_at, id } of rows.slice(0, position).reverse()) {
        if (created_at < border) {
            break;
        }
        border = justBefore(border);
        moved.push({ created_at: border, id });
    }
    return { at, moved };
}

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

function listRows(
    scope: MedusaContainer,
    customerId: string,
): Promise<SavedRow[]> {
    return peopleOf(scope).listSavedDishes(
        { customer_id: customerId },
        { order: { created_at: 'ASC', id: 'ASC' } },
    );
}

export async function readSavedDishes(
    scope: MedusaContainer,
    customerId: string,
): Promise<SavedDishes> {
    const rows = await listRows(scope, customerId);
    return { dishIds: rows.map(({ dish_id }) => dish_id) };
}

async function requireDish(
    scope: MedusaContainer,
    dishId: string,
): Promise<void> {
    const details = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishDetails({ product_id: dishId });
    const { data: published } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: ['id'],
            filters: { id: dishId, status: ProductStatus.PUBLISHED },
        });
    if (details.length === 0 || published.length === 0) {
        throwProblem(ProblemCode.NotFound, {});
    }
}

async function addRow(
    scope: MedusaContainer,
    customerId: string,
    dishId: string,
    at: Date,
): Promise<string | null> {
    try {
        const added = await peopleOf(scope).createSavedDishes({
            created_at: at,
            customer_id: customerId,
            dish_id: dishId,
        });
        return added.id;
    } catch (error) {
        const { dishIds } = await readSavedDishes(scope, customerId);
        if (dishIds.includes(dishId)) {
            return null;
        }
        throw error;
    }
}

const saveDishStep = createStep(
    'save-dish-for-customer-step',
    async (
        { actor: { customerId }, wish }: SaveDishForCustomerInput,
        { container },
    ) => {
        const { dishId, position, saved } = wish;
        const rows = await listRows(container, customerId);
        const known = rows.find(({ dish_id }) => dish_id === dishId);
        const undo: Undo = {};
        if (saved === (known !== undefined)) {
            return new StepResponse(undefined, undo);
        }
        const people = peopleOf(container);
        if (known !== undefined) {
            await people.deleteSavedDishes(known.id);
            return new StepResponse(undefined, { removed: known });
        }
        await requireDish(container, dishId);
        const { at, moved } = roomAt(rows, position, new Date());
        const addedId = await addRow(container, customerId, dishId, at);
        if (addedId === null) {
            return new StepResponse(undefined, undo);
        }
        const movedIds = new Set(moved.map(({ id }) => id));
        const before = rows.filter(({ id }) => movedIds.has(id));
        try {
            await people.updateSavedDishes([...moved]);
        } catch (error) {
            await people.deleteSavedDishes(addedId);
            throw error;
        }
        return new StepResponse(undefined, { addedId, moved: before });
    },
    async (undo, { container }) => {
        const people = peopleOf(container);
        if (undo?.addedId !== undefined) {
            await people.deleteSavedDishes(undo.addedId);
        }
        if (undo?.moved !== undefined) {
            await people.updateSavedDishes(
                undo.moved.map(({ created_at, id }) => ({ created_at, id })),
            );
        }
        if (undo?.removed !== undefined) {
            const { created_at, customer_id, dish_id, id } = undo.removed;
            await people.createSavedDishes({
                created_at,
                customer_id,
                dish_id,
                id,
            });
        }
    },
);

const readSavedDishesStep = createStep(
    'read-saved-dishes',
    async (customerId: string, { container }) =>
        new StepResponse(await readSavedDishes(container, customerId)),
);

export const saveDishForCustomer = createWorkflow(
    'save-dish-for-customer',
    (input: WorkflowData<SaveDishForCustomerInput>) => {
        saveDishStep(input);
        return new WorkflowResponse(
            readSavedDishesStep(input.actor.customerId),
        );
    },
);
