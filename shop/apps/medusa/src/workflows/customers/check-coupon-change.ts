import { isDeepStrictEqual } from 'node:util';

import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { dayOf } from '@minomarkt/shared/dates';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { readSettings } from '~/modules/system/settings/read';
import { refuseOtherState, stateOf } from '~/workflows/catalogue/state-of';

import { readSubjects } from '../catalogue/subjects.ts';
import type { CouponInput } from './coupon-input.ts';
import type { NamesById } from './coupon-lines.ts';
import {
    type CouponRow,
    findCouponRow,
    wasCouponUsed,
} from './read/coupon-rows.ts';

export const CouponWork = {
    Change: 'change',
    Delete: 'delete',
    Make: 'make',
    Stop: 'stop',
} as const;

export type CouponWork = (typeof CouponWork)[keyof typeof CouponWork];

export type CouponChange =
    | {
          readonly coupon: CouponInput;
          readonly promotionId: null;
          readonly work: typeof CouponWork.Make;
      }
    | {
          readonly coupon: CouponInput;
          readonly promotionId: string;
          readonly seen: string;
          readonly switchOn: boolean;
          readonly work: typeof CouponWork.Change;
      }
    | {
          readonly promotionId: string;
          readonly work: typeof CouponWork.Delete | typeof CouponWork.Stop;
      };

const STATE_OFF = 'inactive';

function fieldsOf({
    code,
    conditions,
    discount,
    endsOn,
    isWelcome,
    note,
    startsOn,
}: CouponInput): Readonly<Record<string, unknown>> {
    return {
        code,
        discount,
        endsOn,
        isWelcome,
        note,
        startsOn,
        ...Object.fromEntries(
            Object.entries(conditions).map(([name, value]) => [
                `conditions.${name}`,
                value,
            ]),
        ),
    };
}

export function changedCouponFields(
    before: CouponInput,
    after: CouponInput,
): string[] {
    const old = fieldsOf(before);
    return Object.entries(fieldsOf(after)).flatMap(([name, value]) =>
        isDeepStrictEqual(old[name], value) ? [] : [name],
    );
}

export function savedStateOf(row: CouponRow): string {
    return stateOf({ ...fieldsOf(row), isOn: row.isOn });
}

function refuseFields(...fields: readonly string[]): never {
    return throwProblem(ProblemCode.DetailsMissing, {
        fields: fields.map((field) => ({ fault: DetailFault.Invalid, field })),
    });
}

function refuseNow(): never {
    return throwProblem(ProblemCode.NotPossibleNow, {
        at: null,
        person: null,
        state: null,
    });
}

export async function isCodeTaken(
    scope: MedusaContainer,
    code: string,
    ownId: string | null = null,
): Promise<boolean> {
    const found = await scope
        .resolve(Modules.PROMOTION)
        .listPromotions(
            { code: { $ilike: code.replaceAll('_', String.raw`\_`) } },
            { select: ['id'] },
        );
    return found.some(({ id }) => id !== ownId);
}

export async function readCouponNames(
    scope: MedusaContainer,
    ...coupons: readonly Pick<CouponInput, 'conditions'>[]
): Promise<NamesById> {
    const dishIds = [
        ...new Set(
            coupons.flatMap(({ conditions: { notDishIds, onlyDishIds } }) => [
                ...onlyDishIds,
                ...notDishIds,
            ]),
        ),
    ];
    const categoryIds = [
        ...new Set(
            coupons.flatMap(
                ({ conditions: { notCategoryIds, onlyCategoryIds } }) => [
                    ...onlyCategoryIds,
                    ...notCategoryIds,
                ],
            ),
        ),
    ];
    const catalogue = scope.resolve(Modules.PRODUCT);
    const [dishes, categories] = await Promise.all([
        dishIds.length === 0
            ? []
            : catalogue.listProducts(
                  { id: dishIds },
                  { select: ['id', 'title'], take: dishIds.length },
              ),
        categoryIds.length === 0
            ? []
            : catalogue.listProductCategories(
                  { id: categoryIds },
                  { select: ['id', 'name'], take: categoryIds.length },
              ),
    ]);
    return new Map([
        ...dishes.map(({ id, title }) => [id, title] as const),
        ...categories.map(({ id, name }) => [id, name] as const),
    ]);
}

async function unknownChoices(
    scope: MedusaContainer,
    { conditions }: CouponInput,
): Promise<string[]> {
    const [subjects, names] = await Promise.all([
        readSubjects(scope, [
            ...conditions.onlyDishIds,
            ...conditions.notDishIds,
        ]),
        readCouponNames(scope, { conditions }),
    ]);
    const dishes = new Set(
        subjects
            .filter(({ subject }) => subject === VersionSubject.Dish)
            .map(({ productId }) => productId),
    );
    const isUnknownDish = (id: string): boolean => !dishes.has(id);
    const isUnknownCategory = (id: string): boolean => !names.has(id);
    return [
        ...(conditions.onlyDishIds.some(isUnknownDish)
            ? ['conditions.onlyDishIds']
            : []),
        ...(conditions.notDishIds.some(isUnknownDish)
            ? ['conditions.notDishIds']
            : []),
        ...(conditions.onlyCategoryIds.some(isUnknownCategory)
            ? ['conditions.onlyCategoryIds']
            : []),
        ...(conditions.notCategoryIds.some(isUnknownCategory)
            ? ['conditions.notCategoryIds']
            : []),
    ];
}

async function requireGoodFields(
    scope: MedusaContainer,
    coupon: CouponInput,
    before: CouponRow | null,
): Promise<void> {
    const changed =
        before === null
            ? Object.keys(fieldsOf(coupon))
            : changedCouponFields(before, coupon);
    const locked =
        before !== null && (await wasCouponUsed(scope, before.promotionId))
            ? changed.filter((name) => name === 'code' || name === 'discount')
            : [];
    if (locked.length > 0) {
        refuseFields(...locked);
    }
    if (
        changed.includes('code') &&
        (await isCodeTaken(scope, coupon.code, before?.promotionId ?? null))
    ) {
        refuseFields('code');
    }
    if (
        changed.includes('endsOn') &&
        coupon.endsOn !== null &&
        coupon.endsOn < dayOf(new Date())
    ) {
        refuseFields('endsOn');
    }
    const unknown = (await unknownChoices(scope, coupon)).filter((name) =>
        changed.includes(name),
    );
    if (unknown.length > 0) {
        refuseFields(...unknown);
    }
}

export async function requirePossible(
    scope: MedusaContainer,
    change: CouponChange,
): Promise<CouponRow | null> {
    if (change.work === CouponWork.Make) {
        await requireGoodFields(scope, change.coupon, null);
        return null;
    }
    const before = await findCouponRow(scope, change.promotionId);
    if (before === null) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const { enabled, promotionId } = await readSettings(SettingGroup.Welcome, {
        fresh: true,
    });
    const isChosen = promotionId === before.promotionId;
    switch (change.work) {
        case CouponWork.Change: {
            refuseOtherState(savedStateOf(before), change.seen);
            if (isChosen && enabled && !change.coupon.isWelcome) {
                refuseFields('isWelcome');
            }
            await requireGoodFields(scope, change.coupon, before);
            return before;
        }
        case CouponWork.Stop: {
            if (!before.isOn) {
                throwProblem(ProblemCode.AlreadyDone, {
                    at: null,
                    person: null,
                    state: STATE_OFF,
                });
            }
            return isChosen && enabled ? refuseNow() : before;
        }
        case CouponWork.Delete: {
            return isChosen || (await wasCouponUsed(scope, before.promotionId))
                ? refuseNow()
                : before;
        }
    }
}
