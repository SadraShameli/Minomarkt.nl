import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { withCatalogueLock } from '~/lib/locks';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';

import { dishesWithGroups } from './affected-dishes';
import { refuseField } from './product-fields';
import { isLocalAddressTaken } from './read/read-local-addresses';
import {
    readStoredTerm,
    readTermUse,
    type StoredTerm,
} from './read/read-terms';
import { TermInput } from './schemas';
import {
    type CatalogueAct,
    CatalogueWork,
    logCatalogue,
    runAsStaff,
} from './staff-work';
import { requireSameState } from './state-of';
import { tellDishesChanged } from './subjects';

export const NewTermBody = TermInput.extend({ kind: z.enum(TermKind) });
export type NewTermBody = z.infer<typeof NewTermBody>;

export const SaveTermBody = z.strictObject({
    state: z.string().min(1),
    term: TermInput,
});
export type SaveTermBody = z.infer<typeof SaveTermBody>;

export interface SaveTermInput extends CatalogueAct {
    readonly target:
        | { readonly kind: TermKind; readonly termId: null }
        | { readonly state: string; readonly termId: string };
    readonly wanted: TermInput;
}

export interface SavedTerm {
    readonly fields: readonly string[];
    readonly termId: string;
}

interface WrittenTerm {
    readonly moved: {
        readonly id: string;
        readonly kind: TermKind;
        readonly newAddress: string;
        readonly oldAddress: string;
    } | null;
    readonly saved: SavedTerm;
}

interface UndoTerm {
    readonly before: StoredTerm | null;
    readonly termId: string;
}

export async function dishesWithTerms(
    scope: MedusaContainer,
    termIds: readonly string[],
): Promise<string[]> {
    const uses = [...(await readTermUse(scope, termIds)).values()];
    return [
        ...new Set([
            ...uses.flatMap(({ dishes }) => dishes.map(({ id }) => id)),
            ...(await dishesWithGroups(
                scope,
                uses.flatMap(({ choices }) =>
                    choices.map(({ groupId }) => groupId),
                ),
            )),
        ]),
    ];
}

async function requireFreeAddress(
    scope: MedusaContainer,
    kind: TermKind,
    address: string,
    termId: string | null,
): Promise<void> {
    const [other] = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishTerms({ address, kind }, { select: ['id'], take: 1 });
    if (
        (other && other.id !== termId) ||
        (await isLocalAddressTaken(scope, [kind], address, termId))
    ) {
        refuseField('address');
    }
}

function changedFields(before: StoredTerm, after: StoredTerm): string[] {
    return Object.entries(after)
        .filter(([field, value]) => before[field as keyof StoredTerm] !== value)
        .map(([field]) => field);
}

async function makeTerm(
    dishes: DishService,
    kind: TermKind,
    wanted: TermInput,
): Promise<WrittenTerm> {
    const last = await dishes.listDishTerms({ kind }, { select: ['id'] });
    const { id } = await dishes.createDishTerms({
        ...wanted,
        kind,
        position: wanted.position ?? last.length,
    });
    return {
        moved: null,
        saved: { fields: Object.keys(wanted), termId: id },
    };
}

const writeTerm = createStep(
    'write-term',
    async ({ target, wanted }: SaveTermInput, { container }) => {
        const dishes = container.resolve<DishService>(DISH_MODULE);
        if (target.termId === null) {
            await requireFreeAddress(
                container,
                target.kind,
                wanted.address,
                null,
            );
            const made = await makeTerm(dishes, target.kind, wanted);
            return new StepResponse<WrittenTerm, UndoTerm>(made, {
                before: null,
                termId: made.saved.termId,
            });
        }
        const before = await readStoredTerm(container, target.termId);
        requireSameState(before, target.state);
        await requireFreeAddress(
            container,
            before.kind,
            wanted.address,
            before.id,
        );
        const after = {
            ...before,
            ...wanted,
            position: wanted.position ?? before.position,
        };
        await dishes.updateDishTerms(after);
        const moved =
            before.address === after.address
                ? null
                : {
                      id: before.id,
                      kind: before.kind,
                      newAddress: after.address,
                      oldAddress: before.address,
                  };
        return new StepResponse<WrittenTerm, UndoTerm>(
            {
                moved,
                saved: {
                    fields: changedFields(before, after),
                    termId: before.id,
                },
            },
            { before, termId: before.id },
        );
    },
    async (written, { container }) => {
        if (!written) {
            return;
        }
        const dishes = container.resolve<DishService>(DISH_MODULE);
        await (written.before === null
            ? dishes.deleteDishTerms([written.termId])
            : dishes.updateDishTerms(written.before));
    },
);

const findDishes = createStep(
    'find-dishes-with-term',
    async ({ termId }: { termId: string }, { container }) =>
        new StepResponse(await dishesWithTerms(container, [termId])),
);

export const saveTerm = createWorkflow('save-term', (input: SaveTermInput) =>
    withCatalogueLock(() => {
        const { moved, saved } = writeTerm(input);
        when(
            'term-changed',
            { saved },
            (data) => data.saved.fields.length > 0,
        ).then(() => {
            const productIds = findDishes({ termId: saved.termId });
            tellDishesChanged({ productIds });
            logCatalogue(CatalogueWork.SaveTerm, input, {
                fields: saved.fields,
                subject: saved.termId,
            });
        });
        when('address-changed', { moved }, (data) => data.moved !== null).then(
            () => {
                emitEventStep({
                    data: transform({ moved }, (data) => ({ ...data.moved })),
                    eventName: ShopEvent.AddressChanged,
                });
            },
        );
        return new WorkflowResponse(saved);
    }),
);

export function startSavingTerm(
    scope: MedusaContainer,
    person: StaffPerson,
    { target, wanted }: Pick<SaveTermInput, 'target' | 'wanted'>,
): Promise<SavedTerm> {
    return runAsStaff(scope, person, { subject: target.termId }, (act) =>
        saveTerm(scope).run({
            input: { ...act, target, wanted },
        }),
    );
}
