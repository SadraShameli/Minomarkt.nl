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
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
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
import {
    asStaff,
    type CatalogueAct,
    CatalogueWork,
} from './staff-work.ts';
import { refuseOtherState } from './state-of.ts';
import { tellDishesChanged } from './tell-dishes.ts';

const MOST_IN_LIST = 2000;
const MOST_IN_LOG = 200;

export const SaveOrderBody = z.strictObject({
    ids: z.array(Id).min(1).max(MOST_IN_LIST),
    subject: z.enum(VersionSubject),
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
    readonly create: (rows: NewRow[]) => Promise<readonly { id: string }[]>;
    readonly list: () => Promise<
        readonly (PlacedRow & { readonly product_id: string })[]
    >;
    readonly remove: (ids: string[]) => Promise<unknown>;
    readonly update: (rows: PlacedRow[]) => Promise<unknown>;
}

function placesOf(scope: MedusaContainer, subject: VersionSubject): Places {
    if (subject === VersionSubject.Package) {
        const packages = scope.resolve<PackagesService>(PACKAGES_MODULE);
        return {
            create: (rows) => packages.createPackageDetails(rows),
            list: () => packages.listPackageDetails({}),
            remove: (ids) => packages.deletePackageDetails(ids),
            update: (rows) => packages.updatePackageDetails(rows),
        };
    }
    const dishes = scope.resolve<DishService>(DISH_MODULE);
    return {
        create: (rows) => dishes.createDishDetails(rows),
        list: () => dishes.listDishDetails({}),
        remove: (ids) => dishes.deleteDishDetails(ids),
        update: (rows) => dishes.updateDishDetails(rows),
    };
}

async function readIds(
    scope: MedusaContainer,
    subject: VersionSubject,
): Promise<string[]> {
    const listed =
        subject === VersionSubject.Package
            ? await readPackageList(scope)
            : await readDishList(scope);
    return listed.map(({ id }) => id);
}

const writeOrder = createStep(
    'write-catalogue-order',
    async ({ ids, subject }: SaveOrderBody, { container }) => {
        const known = await readIds(container, subject);
        refuseOtherState(
            known.toSorted().join(' '),
            ids.toSorted().join(' '),
        );
        const places = placesOf(container, subject);
        const stored = new Map(
            (await places.list()).map((row) => [row.product_id, row]),
        );
        const wanted = ids.map((productId, position) => ({
            position,
            productId,
            row: stored.get(productId),
        }));
        const moved = wanted.flatMap(({ position, row }) =>
            row && row.position !== position
                ? [{ id: row.id, was: row.position, position }]
                : [],
        );
        const previous = moved.map(({ id, was }) => ({ id, position: was }));
        const added = wanted.flatMap(({ position, productId, row }) =>
            row ? [] : [{ position, product_id: productId }],
        );
        await places.update(
            moved.map(({ id, position }) => ({ id, position })),
        );
        let made: readonly { id: string }[];
        try {
            made = await places.create(added);
        } catch (error) {
            await places.update(previous);
            throw error;
        }
        return new StepResponse(
            wanted
                .filter(({ position, row }) => row?.position !== position)
                .map(({ productId }) => productId),
            { madeIds: made.map(({ id }) => id), previous, subject },
        );
    },
    async (written, { container }) => {
        if (written) {
            const places = placesOf(container, written.subject);
            await places.update(written.previous);
            await places.remove(written.madeIds);
        }
    },
);

export const saveOrder = createWorkflow('save-order', (input: SaveOrderInput) =>
    withCatalogueLock(() => {
        const movedIds = writeOrder(input.order);
        when(
            'order-changed',
            { movedIds },
            (data) => data.movedIds.length > 0,
        ).then(() => {
            tellDishesChanged({ productIds: movedIds });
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
