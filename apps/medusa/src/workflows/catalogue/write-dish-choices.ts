import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';

import { CHOICES_MODULE } from '~/modules/choices/index';
import type { DishChoice } from '~/modules/choices/models/dish-choice';
import type { ChoicesService } from '~/modules/choices/service';

import type { DishVersion } from './write-version';

export type DishChoiceRow = Pick<
    InferTypeOf<typeof DishChoice>,
    'available' | 'label' | 'off_by' | 'price_cents' | 'variant_id'
> & { readonly choice_id: string; readonly off_until: string | null };

export interface DishChoiceRows {
    readonly choices: readonly DishChoiceRow[];
    readonly groups: readonly {
        readonly group_id: string;
        readonly position: number;
    }[];
}

interface Changes<Row, Stored> {
    readonly added: readonly Row[];
    readonly gone: readonly Stored[];
    readonly kept: readonly (Row & { readonly id: string })[];
}

export const AS_IN_GROUP = {
    available: null,
    label: null,
    off_by: null,
    off_until: null,
    price_cents: null,
    variant_id: null,
} as const;

function hasOwnValue({ choice_id, off_by, ...own }: DishChoiceRow): boolean {
    return Object.values(own).some((value) => value !== null);
}

export function onlyOwnValues(rows: readonly DishChoiceRow[]): DishChoiceRow[] {
    return rows.filter(hasOwnValue);
}

export function putChoicesBack(
    earlier: DishVersion['choices'],
    stored: readonly DishChoiceRow[],
): DishChoiceRow[] {
    const known = new Set(earlier.map(({ choice_id }) => choice_id));
    return onlyOwnValues([
        ...earlier.map(({ choice_id, label, price_cents }) => ({
            ...AS_IN_GROUP,
            ...stored.find((row) => row.choice_id === choice_id),
            choice_id,
            label,
            price_cents,
        })),
        ...stored
            .filter(({ choice_id }) => !known.has(choice_id))
            .map((row) => ({ ...row, label: null, price_cents: null })),
    ]);
}

export async function readDishChoiceRows(
    scope: MedusaContainer,
    productId: string,
): Promise<DishChoiceRows> {
    const service = scope.resolve<ChoicesService>(CHOICES_MODULE);
    const [groups, choices] = await Promise.all([
        service.listDishChoiceGroups(
            { product_id: productId },
            { order: { position: 'ASC', id: 'ASC' } },
        ),
        service.listDishChoices({ product_id: productId }),
    ]);
    return {
        choices: choices.map((row) => ({
            available: row.available,
            choice_id: row.choice_id,
            label: row.label,
            off_by: row.off_by,
            off_until:
                row.off_until === null
                    ? null
                    : new Date(row.off_until).toISOString(),
            price_cents: row.price_cents,
            variant_id: row.variant_id,
        })),
        groups: groups.map(({ group_id, position }) => ({
            group_id,
            position,
        })),
    };
}

function compare<Row, Stored extends { readonly id: string }>(
    stored: readonly Stored[],
    wanted: readonly Row[],
    isSame: (stored: Stored, wanted: Row) => boolean,
): Changes<Row, Stored> {
    return {
        added: wanted.filter((row) => stored.every((one) => !isSame(one, row))),
        gone: stored.filter((one) => wanted.every((row) => !isSame(one, row))),
        kept: wanted.flatMap((row) => {
            const found = stored.find((one) => isSame(one, row));
            return found ? [{ ...row, id: found.id }] : [];
        }),
    };
}

async function putRows(
    scope: MedusaContainer,
    productId: string,
    rows: DishChoiceRows,
): Promise<void> {
    const service = scope.resolve<ChoicesService>(CHOICES_MODULE);
    const ofDish = { product_id: productId };
    const [storedGroups, storedChoices] = await Promise.all([
        service.listDishChoiceGroups(ofDish),
        service.listDishChoices(ofDish),
    ]);
    const groups = compare(
        storedGroups,
        rows.groups,
        (one, row) => one.group_id === row.group_id,
    );
    const choices = compare(
        storedChoices,
        rows.choices.map((row) => ({
            ...row,
            off_until: row.off_until === null ? null : new Date(row.off_until),
        })),
        (one, row) => one.choice_id === row.choice_id,
    );
    await service.deleteDishChoiceGroups(groups.gone.map(({ id }) => id));
    await service.deleteDishChoices(choices.gone.map(({ id }) => id));
    await service.updateDishChoiceGroups([...groups.kept]);
    await service.updateDishChoices([...choices.kept]);
    await service.createDishChoiceGroups(
        groups.added.map((row) => ({ ...row, ...ofDish })),
    );
    await service.createDishChoices(
        choices.added.map((row) => ({ ...row, ...ofDish })),
    );
}

export const writeDishChoices = createStep(
    'write-dish-choices',
    async (
        { productId, rows }: { productId: string; rows: DishChoiceRows },
        { container },
    ) => {
        const previous = await readDishChoiceRows(container, productId);
        try {
            await putRows(container, productId, rows);
        } catch (error) {
            await putRows(container, productId, previous);
            throw error;
        }
        return new StepResponse(null, { productId, rows: previous });
    },
    async (previous, { container }) => {
        if (previous) {
            await putRows(container, previous.productId, previous.rows);
        }
    },
);
