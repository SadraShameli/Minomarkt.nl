import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

import { CHOICES_MODULE } from '~/modules/choices/index';
import type { ChoicesService } from '~/modules/choices/service';

import { refuseField } from './product-fields.ts';
import type { DishChoicesInput } from './schemas.ts';
import {
    AS_IN_GROUP,
    type DishChoiceRow,
    type DishChoiceRows,
    onlyOwnValues,
} from './write-dish-choices.ts';

interface OwnVariant {
    readonly manage_inventory: false;
    readonly options: Record<string, string>;
    readonly prices: never[];
    readonly product_id: string;
    readonly title: string;
}

export interface DishChoicesPlan {
    readonly changedChoiceIds: string[];
    readonly changedGroupIds: string[];
    readonly droppedVariantIds: readonly string[];
    readonly newVariantFor: readonly string[];
    readonly newVariants: OwnVariant[];
    readonly optionId: string;
    readonly rows: DishChoiceRows;
    readonly stock: readonly {
        readonly choiceId: string;
        readonly name: string;
        readonly seen: number | null;
        readonly stock: number;
    }[];
}

type WantedChoice = DishChoicesInput['choices'][number];

async function readLabels(
    scope: MedusaContainer,
    { choices, group_ids }: DishChoicesInput,
): Promise<ReadonlyMap<string, string>> {
    const service = scope.resolve<ChoicesService>(CHOICES_MODULE);
    const [groups, known] = await Promise.all([
        service.listChoiceGroups({ id: group_ids }, { select: ['id'] }),
        service.listChoices({ group_id: group_ids }),
    ]);
    if (groups.length !== group_ids.length) {
        refuseField('group_ids');
    }
    const labels = new Map(known.map(({ id, label }) => [id, label]));
    if (choices.some(({ choice_id }) => !labels.has(choice_id))) {
        refuseField('choices');
    }
    return labels;
}

function availabilityOf(
    { available }: WantedChoice,
    stored: DishChoiceRow | undefined,
    person: string | null,
): Pick<DishChoiceRow, 'available' | 'off_by' | 'off_until'> {
    return stored?.available === available
        ? {
              available,
              off_by: stored.off_by,
              off_until: stored.off_until,
          }
        : {
              available,
              off_by: available === false ? person : null,
              off_until: null,
          };
}

function toRow(
    wanted: WantedChoice,
    stored: DishChoiceRow | undefined,
    person: string | null,
): DishChoiceRow {
    return {
        ...availabilityOf(wanted, stored, person),
        choice_id: wanted.choice_id,
        label: wanted.label,
        price_cents: wanted.price_cents,
        variant_id: wanted.stock === null ? null : (stored?.variant_id ?? null),
    };
}

function isSameRow(
    one: DishChoiceRow | undefined,
    other: DishChoiceRow | undefined,
): boolean {
    const own = ({ choice_id, ...values }: DishChoiceRow) =>
        JSON.stringify(Object.entries(values).toSorted());
    return (
        own({ ...AS_IN_GROUP, choice_id: '', ...one }) ===
        own({ ...AS_IN_GROUP, choice_id: '', ...other })
    );
}

export async function planDishChoices(
    scope: MedusaContainer,
    {
        before,
        person,
        productId,
        wanted,
    }: {
        readonly before: DishChoiceRows;
        readonly person: string | null;
        readonly productId: string;
        readonly wanted: DishChoicesInput;
    },
): Promise<DishChoicesPlan> {
    const [labels, product] = await Promise.all([
        readLabels(scope, wanted),
        scope
            .resolve(Modules.PRODUCT)
            .retrieveProduct(productId, { relations: ['options'] }),
    ]);
    const [option] = product.options;
    if (!option) {
        throw new Error('This dish has no option for its variants.');
    }
    const storedOf = (choiceId: string): DishChoiceRow | undefined =>
        before.choices.find(({ choice_id }) => choice_id === choiceId);
    const rows = wanted.choices.map((choice) =>
        toRow(choice, storedOf(choice.choice_id), person),
    );
    const stock = wanted.choices.flatMap(
        ({ choice_id, label, seen_stock = null, stock: number }) =>
            number === undefined || number === null
                ? []
                : [
                      {
                          choiceId: choice_id,
                          name: `${product.title}: ${label ?? labels.get(choice_id)}`,
                          seen: seen_stock,
                          stock: number,
                      },
                  ],
    );
    const newVariantFor = stock
        .map(({ choiceId }) => choiceId)
        .filter((choiceId) => !storedOf(choiceId)?.variant_id);
    const keptVariantIds = new Set(rows.map(({ variant_id }) => variant_id));
    const kept = onlyOwnValues(rows);
    const choiceIds = new Set([
        ...before.choices.map(({ choice_id }) => choice_id),
        ...rows.map(({ choice_id }) => choice_id),
    ]);
    const oldGroupIds = before.groups.map(({ group_id }) => group_id);
    return {
        changedChoiceIds: [...choiceIds].filter(
            (choiceId) =>
                stock.some((one) => one.choiceId === choiceId) ||
                !isSameRow(
                    storedOf(choiceId),
                    kept.find(({ choice_id }) => choice_id === choiceId),
                ),
        ),
        changedGroupIds: [
            ...new Set([...oldGroupIds, ...wanted.group_ids]),
        ].filter(
            (groupId) =>
                oldGroupIds.indexOf(groupId) !==
                wanted.group_ids.indexOf(groupId),
        ),
        droppedVariantIds: before.choices.flatMap(({ variant_id }) =>
            variant_id === null || keptVariantIds.has(variant_id)
                ? []
                : [variant_id],
        ),
        newVariantFor,
        newVariants: newVariantFor.map((choiceId) => ({
            manage_inventory: false,
            options: { [option.title]: choiceId },
            prices: [],
            product_id: productId,
            title: labels.get(choiceId) ?? choiceId,
        })),
        optionId: option.id,
        rows: {
            choices: rows,
            groups: wanted.group_ids.map((group_id, position) => ({
                group_id,
                position,
            })),
        },
        stock,
    };
}

export function withNewVariants(
    { newVariantFor, rows }: Pick<DishChoicesPlan, 'newVariantFor' | 'rows'>,
    variantIds: readonly string[],
): DishChoiceRows {
    return {
        ...rows,
        choices: onlyOwnValues(
            rows.choices.map((row) => ({
                ...row,
                variant_id:
                    variantIds[newVariantFor.indexOf(row.choice_id)] ??
                    row.variant_id,
            })),
        ),
    };
}
