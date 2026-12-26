import type { ExecArgs } from '@medusajs/framework/types';

import {
    Availability,
    type ChoiceGroup,
    choiceGroups,
} from '../../../../infra/start-data/data/choices.ts';
import {
    type Dish,
    dishes,
} from '../../../../infra/start-data/data/dishes.ts';
import type { TermKey } from '../../../../infra/start-data/data/terms.ts';
import { CHOICES_MODULE } from '../modules/choices';
import type { ChoicesService } from '../modules/choices/service';
import { AvailabilityState } from '../workflows/catalogue/availability';
import { stateOfChoices } from '../workflows/catalogue/read/read-dish-choices';
import { saveChoiceGroup } from '../workflows/catalogue/save-choice-group';
import { saveDishChoices } from '../workflows/catalogue/save-dish-choices';
import type {
    ChoiceGroupInput,
    DishChoicesInput,
} from '../workflows/catalogue/schemas';
import { setAvailability } from '../workflows/catalogue/set-availability';
import { readDishChoiceRows } from '../workflows/catalogue/write-dish-choices';
import { newAct, pick, readDishIds, readTermIds } from './example-shop';

type Container = ExecArgs['container'];

interface KnownChoices {
    readonly choiceIds: ReadonlyMap<string, string>;
    readonly groupIds: ReadonlyMap<string, string>;
}

const IS_ON = {
    [Availability.Off]: false,
    [Availability.OffUntilTomorrow]: false,
    [Availability.On]: true,
} as const satisfies Record<Availability, boolean>;

async function readKnown(container: Container): Promise<KnownChoices> {
    const rows = await container
        .resolve<ChoicesService>(CHOICES_MODULE)
        .listChoiceGroups(
            { staff_name: choiceGroups.map(({ staffName }) => staffName) },
            { relations: ['choices'] },
        );
    const known = choiceGroups.flatMap((group) => {
        const row = rows.find((one) => one.staff_name === group.staffName);
        return row ? [{ group, row }] : [];
    });
    return {
        choiceIds: new Map<string, string>(
            known.flatMap(({ group, row }) =>
                group.choices.flatMap(({ key, label }) => {
                    const choice = row.choices.find(
                        (one) => one.label === label,
                    );
                    return choice ? [[key, choice.id] as const] : [];
                }),
            ),
        ),
        groupIds: new Map<string, string>(
            known.map(({ group, row }) => [group.key, row.id]),
        ),
    };
}

function describeCondition(
    { shownWhen }: ChoiceGroup,
    { choiceIds, groupIds }: KnownChoices,
): ChoiceGroupInput['shown_when'] {
    if (shownWhen === null) {
        return null;
    }
    const groupId = groupIds.get(shownWhen.group);
    if (groupId === undefined) {
        throw new Error(`There is no group ${shownWhen.group} yet`);
    }
    return {
        choice_ids: pick(choiceIds, shownWhen.choices),
        group_id: groupId,
    };
}

function describeGroup(
    group: ChoiceGroup,
    known: KnownChoices,
    termIds: ReadonlyMap<TermKey, string>,
): ChoiceGroupInput {
    return {
        choices: group.choices.map((choice) => ({
            allergen_ids: pick(termIds, choice.allergens),
            available: choice.availability !== Availability.Off,
            id: null,
            ingredient_id:
                (choice.ingredient && termIds.get(choice.ingredient)) ?? null,
            label: choice.label,
            preselected: choice.isDefault,
            price_cents: choice.priceCents,
            short_text: choice.shortText || null,
            stock: choice.stock,
        })),
        help_text: group.help || null,
        kind: group.kind,
        maximum: group.maximum,
        minimum: group.minimum,
        position: group.position,
        required: group.isRequired,
        shown_when: describeCondition(group, known),
        staff_name: group.staffName,
        title: group.title,
    };
}

async function switchOffUntilTomorrow(
    container: Container,
    { choices }: ChoiceGroup,
): Promise<void> {
    const { choiceIds } = await readKnown(container);
    const keys = choices
        .filter(
            ({ availability }) =>
                availability === Availability.OffUntilTomorrow,
        )
        .map(({ key }) => key);
    for (const id of pick(choiceIds, keys)) {
        await setAvailability(container).run({
            input: {
                ...newAct(),
                id,
                seen: AvailabilityState.On,
                wanted: AvailabilityState.OffUntilTomorrow,
            },
        });
    }
}

async function ensureGroups(container: Container): Promise<void> {
    const termIds = await readTermIds(container);
    for (const group of choiceGroups) {
        const known = await readKnown(container);
        if (!known.groupIds.has(group.key)) {
            await saveChoiceGroup(container).run({
                input: {
                    ...newAct(),
                    groupId: null,
                    state: null,
                    wanted: describeGroup(group, known, termIds),
                },
            });
            await switchOffUntilTomorrow(container, group);
        }
    }
}

function describeDishChoices(
    { choiceChanges, choiceGroups: groups }: Dish,
    { choiceIds, groupIds }: KnownChoices,
): DishChoicesInput {
    return {
        choices: choiceChanges.flatMap((change) => {
            const id = choiceIds.get(change.choice);
            return id === undefined
                ? []
                : [
                      {
                          available:
                              change.availability && IS_ON[change.availability],
                          choice_id: id,
                          label: change.label,
                          price_cents: change.priceCents,
                          stock: change.stock,
                      },
                  ];
        }),
        group_ids: pick(groupIds, groups),
    };
}

async function ensureDishChoices(container: Container): Promise<void> {
    const dishIds = await readDishIds(container);
    const known = await readKnown(container);
    for (const dish of dishes) {
        const productId = dishIds.get(dish.key);
        if (productId === undefined || dish.choiceGroups.length === 0) {
            continue;
        }
        const rows = await readDishChoiceRows(container, productId);
        if (rows.groups.length === 0) {
            await saveDishChoices(container).run({
                input: {
                    ...newAct(),
                    productId,
                    state: stateOfChoices(rows),
                    wanted: describeDishChoices(dish, known),
                },
            });
        }
    }
}

export default async function loadChoices({
    container,
}: ExecArgs): Promise<void> {
    await ensureGroups(container);
    await ensureDishChoices(container);
}
