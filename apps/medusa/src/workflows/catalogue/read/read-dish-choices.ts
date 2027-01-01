import type { MedusaContainer } from '@medusajs/framework/types';
import type { ChoiceKind } from '@minomarkt/shared/values/catalogue';

import { CHOICES_MODULE } from '~/modules/choices/index';
import type { ChoicesService } from '~/modules/choices/service';
import { stateOf } from '~/workflows/catalogue/state-of';
import {
    countedStock,
    readVariantStock,
    type VariantStock,
} from '~/workflows/catalogue/variant-stock';
import {
    type DishChoiceRow,
    type DishChoiceRows,
    readDishChoiceRows,
} from '~/workflows/catalogue/write-dish-choices';
import { readMedusaPrices } from '~/workflows/catalogue/write-price-change';
import { assembleSale } from '~/workflows/menu/read-catalogue';
import { readStoredSale } from '~/workflows/menu/stored-catalogue';

export interface OwnChoice {
    readonly available: boolean | null;
    readonly held: number;
    readonly label: string | null;
    readonly offUntil: string | null;
    readonly priceCents: number | null;
    readonly stock: number | null;
}

export interface DishChoiceForOwner {
    readonly id: string;
    readonly isAvailableInGroup: boolean;
    readonly isStartAnswer: boolean;
    readonly labelInGroup: string;
    readonly own: OwnChoice;
    readonly priceCentsInGroup: number | null;
}

export interface DishGroupForOwner {
    readonly choices: readonly DishChoiceForOwner[];
    readonly id: string;
    readonly kind: ChoiceKind;
    readonly staffName: string;
    readonly title: string;
}

export interface DishChoicesForOwner {
    readonly groups: readonly DishGroupForOwner[];
    readonly state: string;
}

export function stateOfChoices({ choices, groups }: DishChoiceRows): string {
    return stateOf({
        choices: choices.toSorted((one, other) =>
            one.choice_id.localeCompare(other.choice_id),
        ),
        groups,
    });
}

function toOwnChoice(
    row: DishChoiceRow | undefined,
    stock: ReadonlyMap<string, VariantStock>,
): OwnChoice {
    const counted = stock.get(row?.variant_id ?? '');
    return {
        available: row?.available ?? null,
        held: counted?.held ?? 0,
        label: row?.label ?? null,
        offUntil: row?.off_until ?? null,
        priceCents: row?.price_cents ?? null,
        stock: countedStock(counted),
    };
}

export async function readDishChoices(
    scope: MedusaContainer,
    dishId: string,
): Promise<DishChoicesForOwner> {
    const service = scope.resolve<ChoicesService>(CHOICES_MODULE);
    const now = new Date();
    const rows = await readDishChoiceRows(scope, dishId);
    const groupIds = rows.groups.map(({ group_id }) => group_id);
    const [groups, choices, stored] = await Promise.all([
        service.listChoiceGroups({ id: groupIds }),
        service.listChoices(
            { group_id: groupIds },
            { order: { position: 'ASC', id: 'ASC' } },
        ),
        readStoredSale(scope, now, [dishId], dishId),
    ]);
    const [prices, stock] = await Promise.all([
        readMedusaPrices(
            scope,
            choices.map(({ variant_id }) => variant_id),
            now,
        ),
        readVariantStock(
            scope,
            rows.choices.flatMap(({ variant_id }) => variant_id ?? []),
        ),
    ]);
    const startIds = new Set(
        assembleSale(stored, now)
            .flatMap(({ choiceGroups }) => choiceGroups)
            .flatMap(({ choices: offered }) => offered)
            .filter(({ startAnswer }) => startAnswer)
            .map(({ id }) => id),
    );
    return {
        groups: groupIds.flatMap((groupId): DishGroupForOwner[] => {
            const group = groups.find(({ id }) => id === groupId);
            return group
                ? [
                      {
                          choices: choices
                              .filter(({ group_id }) => group_id === groupId)
                              .map((choice) => ({
                                  id: choice.id,
                                  isAvailableInGroup: choice.available,
                                  isStartAnswer: startIds.has(choice.id),
                                  labelInGroup: choice.label,
                                  own: toOwnChoice(
                                      rows.choices.find(
                                          ({ choice_id }) =>
                                              choice_id === choice.id,
                                      ),
                                      stock,
                                  ),
                                  priceCentsInGroup:
                                      prices.get(choice.variant_id)
                                          ?.priceCents ?? null,
                              })),
                          id: group.id,
                          kind: group.kind,
                          staffName: group.staff_name,
                          title: group.title,
                      },
                  ]
                : [];
        }),
        state: stateOfChoices(rows),
    };
}
