import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { withCatalogueLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import { CHOICES_MODULE } from '../../modules/choices/index.ts';
import type { ChoicesService } from '../../modules/choices/service.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { logAction } from '../access/log-action.ts';
import { dishesWithGroups } from './affected-dishes.ts';
import {
    type AvailabilityItem,
    AvailabilityKind,
    AvailabilityState,
    readPairId,
    type SetAvailabilityBody,
} from './availability.ts';
import { readAvailability } from './read/read-availability.ts';
import { asStaff, type CatalogueAct, staffIdOf } from './staff-work.ts';
import { readSubjects, sendDishChanged } from './subjects.ts';

const MIDNIGHT = '00:00';

export interface SetAvailabilityInput
    extends CatalogueAct, SetAvailabilityBody {}

interface SwitchValues {
    readonly available: boolean | null;
    readonly off_by: string | null;
    readonly off_until: Date | null;
}

interface Undo {
    readonly id: string;
    readonly kind: AvailabilityKind;
    readonly offUntil: string | null;
    readonly previous: Omit<SwitchValues, 'off_until'>;
}

export function nextMidnight(now: Date): Date {
    return momentOf(addDays(dayOf(now), 1), MIDNIGHT);
}

function valuesFor(
    kind: AvailabilityKind,
    wanted: AvailabilityState,
    person: string | null,
    now: Date,
): SwitchValues {
    if (wanted === AvailabilityState.On) {
        return {
            available: kind === AvailabilityKind.ChoiceOfDish ? null : true,
            off_by: null,
            off_until: null,
        };
    }
    return {
        available: false,
        off_by: person,
        off_until:
            wanted === AvailabilityState.OffUntilTomorrow
                ? nextMidnight(now)
                : null,
    };
}

async function requireItem(
    scope: MedusaContainer,
    id: string,
): Promise<AvailabilityItem> {
    const { found } = await readAvailability(scope, { id });
    return found[0] ?? throwProblem(ProblemCode.NotFound, {});
}

function requireSeen(
    { offBy, offSince, state }: AvailabilityItem,
    { seen, wanted }: SetAvailabilityBody,
): void {
    const now = { at: offSince, person: offBy, start: null, state };
    if (state === wanted) {
        throwProblem(ProblemCode.AlreadyDone, now);
    }
    if (state !== seen) {
        throwProblem(ProblemCode.ChangedMeanwhile, now);
    }
}

async function readRow(
    scope: MedusaContainer,
    { id, kind }: Pick<Undo, 'id' | 'kind'>,
) {
    const dishes = scope.resolve<DishService>(DISH_MODULE);
    const choices = scope.resolve<ChoicesService>(CHOICES_MODULE);
    switch (kind) {
        case AvailabilityKind.Dish: {
            const [row] = await dishes.listDishDetails({ product_id: id });
            return row ?? dishes.createDishDetails({ product_id: id });
        }
        case AvailabilityKind.Choice:
            return choices.retrieveChoice(id);
        case AvailabilityKind.ChoiceOfDish: {
            const pair = readPairId(id);
            return pair === null
                ? choices.retrieveDishChoice(id)
                : choices.createDishChoices({
                      choice_id: pair.choiceId,
                      product_id: pair.dishId,
                  });
        }
    }
}

async function writeRow(
    scope: MedusaContainer,
    { id: rowId, kind }: Pick<Undo, 'id' | 'kind'>,
    { available, ...values }: SwitchValues,
): Promise<void> {
    const choices = scope.resolve<ChoicesService>(CHOICES_MODULE);
    if (kind === AvailabilityKind.ChoiceOfDish) {
        await choices.updateDishChoices({ ...values, available, id: rowId });
        return;
    }
    const row = { ...values, available: available ?? true, id: rowId };
    if (kind === AvailabilityKind.Dish) {
        await scope.resolve<DishService>(DISH_MODULE).updateDishDetails(row);
    } else {
        await choices.updateChoices(row);
    }
}

export async function dishesOfItem(
    scope: MedusaContainer,
    { id, kind }: Pick<AvailabilityItem, 'id' | 'kind'>,
): Promise<string[]> {
    const choices = scope.resolve<ChoicesService>(CHOICES_MODULE);
    switch (kind) {
        case AvailabilityKind.Dish:
            return [id];
        case AvailabilityKind.Choice: {
            const { group_id } = await choices.retrieveChoice(id);
            return dishesWithGroups(scope, [group_id]);
        }
        case AvailabilityKind.ChoiceOfDish: {
            const { product_id } = await choices.retrieveDishChoice(id);
            return [product_id];
        }
    }
}

const switchItem = createStep(
    'switch-item',
    async (
        { actor, ...asked }: SetAvailabilityInput,
        { container },
    ): Promise<StepResponse<AvailabilityItem, Undo>> => {
        const item = await requireItem(container, asked.id);
        requireSeen(item, asked);
        const { kind } = item;
        const { available, id, off_by, off_until } = await readRow(
            container,
            item,
        );
        await writeRow(
            container,
            { id, kind },
            valuesFor(kind, asked.wanted, staffIdOf(actor), new Date()),
        );
        const isOwnChoice = kind === AvailabilityKind.ChoiceOfDish;
        return new StepResponse(isOwnChoice ? { ...item, id } : item, {
            id,
            kind,
            offUntil:
                off_until === null ? null : new Date(off_until).toISOString(),
            previous: { available, off_by },
        });
    },
    async (undo, { container }) => {
        if (undo) {
            const { offUntil, previous, ...row } = undo;
            await writeRow(container, row, {
                ...previous,
                off_until: offUntil === null ? null : new Date(offUntil),
            });
        }
    },
);

const tellItemChanged = createStep(
    'tell-item-changed',
    async (item: AvailabilityItem, { container, eventGroupId }) => {
        const dishIds = await dishesOfItem(container, item);
        await sendDishChanged(
            container,
            await readSubjects(container, dishIds),
            eventGroupId,
        );
        return new StepResponse(null);
    },
);

export const setAvailability = createWorkflow(
    'set-availability',
    (input: SetAvailabilityInput) =>
        withCatalogueLock(() => {
            const item = switchItem(input);
            tellItemChanged(item);
            logAction(
                transform({ input, item }, (data) => ({
                    action: StaffAction.AvailabilitySet,
                    channel: data.input.channel,
                    details: {
                        on: data.input.wanted === AvailabilityState.On,
                        untilTomorrow:
                            data.input.wanted ===
                            AvailabilityState.OffUntilTomorrow,
                    },
                    key: data.input.key,
                    person: data.input.actor,
                    result: ActionResult.Done,
                    subject: data.item.id,
                    title: data.item.name,
                })),
            );
            return new WorkflowResponse(
                transform({ item }, (data) => ({ id: data.item.id })),
            );
        }),
);

export function startSettingAvailability(
    scope: MedusaContainer,
    person: StaffPerson,
    body: SetAvailabilityBody,
    from: Partial<Pick<CatalogueAct, 'channel' | 'key'>> = {},
): Promise<AvailabilityItem> {
    return asStaff(
        scope,
        person,
        { ...from, action: StaffAction.AvailabilitySet, subject: body.id },
        async (act) => {
            const { result } = await setAvailability(scope).run({
                input: { ...act, ...body },
            });
            return requireItem(scope, result.id);
        },
    );
}
