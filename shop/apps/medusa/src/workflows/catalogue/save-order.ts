import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { TermKind, VersionSubject } from '@minomarkt/shared/values/catalogue';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { withCatalogueLock } from '../../lib/locks.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { PACKAGES_MODULE } from '../../modules/packages/index.ts';
import type { PackagesService } from '../../modules/packages/service.ts';
import { logAction } from '../access/log-action.ts';
import { readDishList } from './read/read-dishes.ts';
import { readPackageList } from './read/read-packages.ts';
import { dishesWithTerms } from './save-term.ts';
import {
    asStaff,
    type CatalogueAct,
    CatalogueWork,
} from './staff-work.ts';
import { refuseOtherState } from './state-of.ts';
import { tellDishesChanged } from './tell-dishes.ts';

const MOST_IN_LIST = 2000;
const MOST_IN_LOG = 200;

const OrderSubject = { ...TermKind, ...VersionSubject } as const;
type OrderSubject = (typeof OrderSubject)[keyof typeof OrderSubject];

export const SaveOrderBody = z.strictObject({
    ids: z.array(Id).min(1).max(MOST_IN_LIST),
    subject: z.enum(OrderSubject),
});
export type SaveOrderBody = z.infer<typeof SaveOrderBody>;

export interface SaveOrderInput extends CatalogueAct {
    readonly order: SaveOrderBody;
}

interface PlacedRow {
    readonly id: string;
    readonly position: number;
}

interface NewRow {
    readonly position: number;
    readonly product_id: string;
}

interface Places {
    readonly added: {
        readonly create: (rows: NewRow[]) => Promise<readonly PlacedRow[]>;
        readonly remove: (ids: string[]) => Promise<unknown>;
    } | null;
    readonly list: () => Promise<ReadonlyMap<string, PlacedRow>>;
    readonly update: (rows: PlacedRow[]) => Promise<unknown>;
}

function isTermKind(subject: OrderSubject): subject is TermKind {
    return Object.values<string>(TermKind).includes(subject);
}

function perProduct(
    rows: readonly (PlacedRow & { readonly product_id: string })[],
): ReadonlyMap<string, PlacedRow> {
    return new Map(rows.map((row) => [row.product_id, row]));
}

function placesOf(scope: MedusaContainer, subject: OrderSubject): Places {
    const dishes = scope.resolve<DishService>(DISH_MODULE);
    if (isTermKind(subject)) {
        return {
            added: null,
            list: async () => {
                const terms = await dishes.listDishTerms({ kind: subject });
                return new Map(terms.map((term) => [term.id, term]));
            },
            update: (rows) => dishes.updateDishTerms(rows),
        };
    }
    if (subject === VersionSubject.Package) {
        const packages = scope.resolve<PackagesService>(PACKAGES_MODULE);
        return {
            added: {
                create: (rows) => packages.createPackageDetails(rows),
                remove: (ids) => packages.deletePackageDetails(ids),
            },
            list: async () =>
                perProduct(await packages.listPackageDetails({})),
            update: (rows) => packages.updatePackageDetails(rows),
        };
    }
    return {
        added: {
            create: (rows) => dishes.createDishDetails(rows),
            remove: (ids) => dishes.deleteDishDetails(ids),
        },
        list: async () => perProduct(await dishes.listDishDetails({})),
        update: (rows) => dishes.updateDishDetails(rows),
    };
}

async function readIds(
    scope: MedusaContainer,
    subject: OrderSubject,
    stored: ReadonlyMap<string, PlacedRow>,
): Promise<string[]> {
    if (isTermKind(subject)) {
        return [...stored.keys()];
    }
    const listed =
        subject === VersionSubject.Package
            ? await readPackageList(scope)
            : await readDishList(scope);
    return listed.map(({ id }) => id);
}

const writeOrder = createStep(
    'write-catalogue-order',
    async ({ ids, subject }: SaveOrderBody, { container }) => {
        const places = placesOf(container, subject);
        const stored = await places.list();
        const known = await readIds(container, subject, stored);
        refuseOtherState(
            known.toSorted().join(' '),
            ids.toSorted().join(' '),
        );
        const wanted = ids.map((id, position) => ({
            id,
            position,
            row: stored.get(id),
        }));
        const moved = wanted.flatMap(({ position, row }) =>
            row && row.position !== position
                ? [{ id: row.id, was: row.position, position }]
                : [],
        );
        const previous = moved.map(({ id, was }) => ({ id, position: was }));
        const missing = wanted.flatMap(({ id, position, row }) =>
            row ? [] : [{ position, product_id: id }],
        );
        await places.update(
            moved.map(({ id, position }) => ({ id, position })),
        );
        let made: readonly PlacedRow[];
        try {
            made = (await places.added?.create(missing)) ?? [];
        } catch (error) {
            await places.update(previous);
            throw error;
        }
        return new StepResponse(
            wanted
                .filter(({ position, row }) => row?.position !== position)
                .map(({ id }) => id),
            { madeIds: made.map(({ id }) => id), previous, subject },
        );
    },
    async (written, { container }) => {
        if (written) {
            const places = placesOf(container, written.subject);
            await places.update(written.previous);
            await places.added?.remove(written.madeIds);
        }
    },
);

const findMovedDishes = createStep(
    'find-moved-dishes',
    async (
        { ids, subject }: { ids: string[]; subject: OrderSubject },
        { container },
    ) =>
        new StepResponse(
            isTermKind(subject) ? await dishesWithTerms(container, ids) : ids,
        ),
);

export const saveOrder = createWorkflow('save-order', (input: SaveOrderInput) =>
    withCatalogueLock(() => {
        const movedIds = writeOrder(input.order);
        when(
            'order-changed',
            { movedIds },
            (data) => data.movedIds.length > 0,
        ).then(() => {
            tellDishesChanged({
                productIds: findMovedDishes({
                    ids: movedIds,
                    subject: input.order.subject,
                }),
            });
            logAction(
                transform({ input, movedIds }, (data) => ({
                    action: StaffAction.CatalogueEdit,
                    channel: data.input.channel,
                    details: {
                        items: data.movedIds.slice(0, MOST_IN_LOG),
                        work: CatalogueWork.SaveOrder,
                    },
                    key: data.input.key,
                    person: data.input.actor,
                    result: ActionResult.Done,
                    subject: data.input.order.subject,
                })),
            );
        });
        return new WorkflowResponse(movedIds);
    }),
);

export function startSavingOrder(
    scope: MedusaContainer,
    person: StaffPerson,
    order: SaveOrderBody,
): Promise<readonly string[]> {
    return asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: order.subject },
        async (act) => {
            const { result } = await saveOrder(scope).run({
                input: { ...act, order },
            });
            return result;
        },
    );
}
