import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import {
    type CartChange,
    type CartLine,
    type CartPackage,
    POINTS_DISCOUNT,
} from '@minomarkt/shared/shapes/cart';
import { CartSubject } from '@minomarkt/shared/values/order';

import { type CheckedCoupon, staysOnCart } from '../cart/check-coupon.ts';

type ChangedLine = Pick<CartLine, 'name' | 'problems'>;

export interface PresentCart {
    readonly lines: readonly ChangedLine[];
    readonly packages: readonly (Pick<CartPackage, 'name' | 'problems'> & {
        readonly lines: readonly ChangedLine[];
    })[];
}

function changeOfLine(name: string, problem: ShopProblem): CartChange[] {
    switch (problem.code) {
        case ProblemCode.DishGone:
            return [{ subject: CartSubject.Dish, name, problem }];
        case ProblemCode.ChoiceOff:
            return [
                {
                    subject: CartSubject.Choice,
                    name: problem.values.choice.name,
                    problem,
                },
            ];
        case ProblemCode.ChoiceRequired:
        case ProblemCode.ChoiceTooFew:
        case ProblemCode.ChoiceTooMany:
            return [
                {
                    subject: CartSubject.Choice,
                    name: problem.values.group.name,
                    problem,
                },
            ];
        default:
            return [];
    }
}

export function lostCodes(
    codesBefore: readonly string[],
    coupons: readonly CheckedCoupon[],
    welcomeCode: string | null,
): string[] {
    const staying = coupons.filter(staysOnCart).map(({ code }) => code);
    return codesBefore.filter(
        (code) =>
            code !== POINTS_DISCOUNT &&
            code !== welcomeCode &&
            !staying.includes(code),
    );
}

export function changesOf(
    { lines, packages }: PresentCart,
    lost: readonly CheckedCoupon[],
): CartChange[] {
    return [
        ...[...lines, ...packages.flatMap((ordered) => ordered.lines)].flatMap(
            ({ name, problems }) =>
                problems.flatMap((problem) => changeOfLine(name, problem)),
        ),
        ...packages.flatMap(({ name, problems }) =>
            problems.map((problem) => ({
                subject: CartSubject.Package,
                name,
                problem,
            })),
        ),
        ...lost.flatMap(({ code, problem }) =>
            problem === null
                ? []
                : [{ subject: CartSubject.Coupon, name: code, problem }],
        ),
    ];
}
