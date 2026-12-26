import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { STAFF_MODULE } from '../../../modules/staff/index.ts';
import type { StaffService } from '../../../modules/staff/service.ts';
import { readSettings } from '../../../modules/system/settings/read.ts';
import {
    readStoredCatalogue,
    type StoredCatalogue,
    variantOf,
} from '../../menu/stored-catalogue.ts';
import { readPeople } from '../../settings/read/owner-settings.ts';
import {
    type Availability,
    type AvailabilityItem,
    AvailabilityKind,
    type AvailabilityQuestion,
    AvailabilityState,
    readPairId,
    stateOfSwitch,
    type Switch,
} from '../availability.ts';

const ACCENTS = /\p{Mark}+/gu;
const SPACES = /\s+/gu;
const MOST_FOUND = 10;

interface Switched extends Switch {
    readonly off_by: string | null;
}

interface FoundItem {
    readonly item: Pick<
        AvailabilityItem,
        'id' | 'kind' | 'name' | 'place' | 'stock'
    >;
    readonly row: Switched;
}

const NEVER_SWITCHED: Switched = {
    available: null,
    off_by: null,
    off_until: null,
};

function plain(text: string): string {
    return text
        .normalize('NFD')
        .replace(ACCENTS, '')
        .replace(SPACES, ' ')
        .trim()
        .toLowerCase();
}

function dishItems(stored: StoredCatalogue): FoundItem[] {
    return stored.dishes.map((dish) => ({
        item: {
            id: dish.id,
            kind: AvailabilityKind.Dish,
            name: dish.title,
            place: null,
            stock:
                stored.stock.get(
                    variantOf(dish, stored.dishChoices)?.id ?? '',
                ) ?? null,
        },
        row:
            stored.details.find(({ product_id }) => product_id === dish.id) ??
            NEVER_SWITCHED,
    }));
}

function choiceItems({ choices, groups, stock }: StoredCatalogue): FoundItem[] {
    return choices.map((choice) => ({
        item: {
            id: choice.id,
            kind: AvailabilityKind.Choice,
            name: choice.label,
            place:
                groups.find(({ id }) => id === choice.group_id)?.staff_name ??
                null,
            stock: stock.get(choice.variant_id) ?? null,
        },
        row: choice,
    }));
}

function ownChoiceItems({
    choices,
    dishChoices,
    dishes,
    stock,
}: StoredCatalogue): FoundItem[] {
    return dishChoices.flatMap((row) => {
        const choice = choices.find(({ id }) => id === row.choice_id);
        const dish = dishes.find(({ id }) => id === row.product_id);
        return choice && dish
            ? [
                  {
                      item: {
                          id: row.id,
                          kind: AvailabilityKind.ChoiceOfDish,
                          name: row.label ?? choice.label,
                          place: dish.title,
                          stock: stock.get(row.variant_id ?? '') ?? null,
                      },
                      row,
                  },
              ]
            : [];
    });
}

function findById(
    { choices, dishChoices, dishes, dishGroups }: StoredCatalogue,
    items: readonly FoundItem[],
    asked: string,
): FoundItem[] {
    const pair = readPairId(asked);
    const own = dishChoices.find(
        ({ choice_id, product_id }) =>
            choice_id === pair?.choiceId && product_id === pair.dishId,
    );
    const known = items.find(({ item }) => item.id === (own?.id ?? asked));
    if (known) {
        return [known];
    }
    const dish = dishes.find(({ id }) => id === pair?.dishId);
    const choice = choices.find(({ id }) => id === pair?.choiceId);
    const isOffered = dishGroups.some(
        ({ group_id, product_id }) =>
            product_id === dish?.id && group_id === choice?.group_id,
    );
    return dish && choice && isOffered
        ? [
              {
                  item: {
                      id: asked,
                      kind: AvailabilityKind.ChoiceOfDish,
                      name: choice.label,
                      place: dish.title,
                      stock: null,
                  },
                  row: NEVER_SWITCHED,
              },
          ]
        : [];
}

function isOff({ item, row }: FoundItem): boolean {
    return stateOfSwitch(row) !== AvailabilityState.On || item.stock === 0;
}

function findByWords(
    items: readonly FoundItem[],
    words: string,
): FoundItem[] {
    const wanted = plain(words);
    if (wanted === '') {
        return [];
    }
    const places = items.map((found) => ({
        found,
        place: plain(found.item.name).indexOf(wanted),
    }));
    return [
        ...places.filter(({ place }) => place === 0),
        ...places.filter(({ place }) => place > 0),
    ]
        .slice(0, MOST_FOUND)
        .map(({ found }) => found);
}

async function readOffSince(
    scope: MedusaContainer,
    ids: readonly string[],
): Promise<ReadonlyMap<string, string>> {
    if (ids.length === 0) {
        return new Map();
    }
    const rows = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listActionLogs(
            {
                action: StaffAction.AvailabilitySet,
                result: ActionResult.Done,
                subject: [...ids],
            },
            { order: { time: 'ASC' }, select: ['id', 'subject', 'time'] },
        );
    return new Map(
        rows.flatMap(({ subject, time }): [string, string][] =>
            subject === null ? [] : [[subject, new Date(time).toISOString()]],
        ),
    );
}

async function describe(
    scope: MedusaContainer,
    items: readonly FoundItem[],
): Promise<ReadonlyMap<FoundItem, AvailabilityItem>> {
    const switchedOff = items.filter(
        ({ row }) => stateOfSwitch(row) !== AvailabilityState.On,
    );
    const [people, since] = await Promise.all([
        readPeople(
            scope,
            switchedOff.map(({ row }) => row.off_by),
        ),
        readOffSince(
            scope,
            switchedOff.map(({ item }) => item.id),
        ),
    ]);
    return new Map(
        items.map((found) => {
            const { item, row } = found;
            const state = stateOfSwitch(row);
            const isSwitchedOff = state !== AvailabilityState.On;
            return [
                found,
                {
                    ...item,
                    offBy: isSwitchedOff
                        ? (people.get(row.off_by ?? '')?.name ?? null)
                        : null,
                    offSince: isSwitchedOff
                        ? (since.get(item.id) ?? null)
                        : null,
                    offUntil:
                        isSwitchedOff && row.off_until !== null
                            ? new Date(row.off_until).toISOString()
                            : null,
                    state,
                },
            ];
        }),
    );
}

function itemsByName(stored: StoredCatalogue): FoundItem[] {
    return [
        ...dishItems(stored),
        ...choiceItems(stored),
        ...ownChoiceItems(stored).filter(isOff),
    ].toSorted((one, other) =>
        one.item.name.localeCompare(other.item.name, 'nl'),
    );
}

export async function readAllAvailability(
    scope: MedusaContainer,
): Promise<AvailabilityItem[]> {
    const items = itemsByName(
        await readStoredCatalogue(scope, null, new Date()),
    );
    return [...(await describe(scope, items)).values()];
}

export async function readAvailability(
    scope: MedusaContainer,
    { id, words = '' }: AvailabilityQuestion = {},
): Promise<Availability> {
    const [stored, { deliveryUrl }] = await Promise.all([
        readStoredCatalogue(scope, null, new Date()),
        readSettings(SettingGroup.Restaurant),
    ]);
    const all = itemsByName(stored);
    const off = all.filter(isOff);
    const found =
        id === undefined
            ? findByWords(all, words)
            : findById(stored, [...all, ...ownChoiceItems(stored)], id);
    const described = await describe(scope, [...new Set([...off, ...found])]);
    const itemsOf = (wanted: readonly FoundItem[]): AvailabilityItem[] =>
        wanted.flatMap((one) => described.get(one) ?? []);
    return { deliveryUrl, found: itemsOf(found), off: itemsOf(off) };
}
