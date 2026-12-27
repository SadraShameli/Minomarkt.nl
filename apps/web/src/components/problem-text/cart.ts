import { amountText } from '@minomarkt/shared/amounts';
import { CouponMoment, ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { POINTS_DISCOUNT } from '@minomarkt/shared/values/order';

import { nameList } from '~/lib/name-list';

import type { ShopWords } from './shop-words';

export function cartProblemText(
    problem: ShopProblem,
    { account, locale, shop }: ShopWords,
): string | null {
    switch (problem.code) {
        case ProblemCode.ChangedMeanwhile: {
            return account('otherCustomer');
        }
        case ProblemCode.DishOff: {
            return shop('off', { name: problem.values.dish.name });
        }
        case ProblemCode.ChoiceOff: {
            return shop('choiceOff', { group: problem.values.group.name });
        }
        case ProblemCode.ChoiceRequired: {
            return shop('choiceRequired', { group: problem.values.group.name });
        }
        case ProblemCode.ChoiceTooFew: {
            const { group, minimum } = problem.values;
            return shop('choiceTooFew', { group: group.name, minimum });
        }
        case ProblemCode.ChoiceTooMany: {
            const { group, maximum } = problem.values;
            return shop('choiceTooMany', { group: group.name, maximum });
        }
        case ProblemCode.NotEnoughStock: {
            const {
                item: { name },
                left,
            } = problem.values;
            return left === 0
                ? shop('stockGone', { name })
                : shop('stockLow', { left, name });
        }
        case ProblemCode.HasYourAllergen: {
            const { allergens, choice, dish } = problem.values;
            return shop('allergens', {
                item: (choice ?? dish).name,
                names: nameList(
                    allergens.map(({ name }) => name),
                    locale,
                ),
            });
        }
        case ProblemCode.PackageIncomplete: {
            return shop('off', { name: problem.values.package.name });
        }
        case ProblemCode.DishGone: {
            return shop('gone', { name: problem.values.dish.name });
        }
        case ProblemCode.LineGone: {
            return shop('lineGone');
        }
        case ProblemCode.PackageGone: {
            return shop('packageGone');
        }
        case ProblemCode.TooManyItems: {
            return shop('itemsMaximum', { maximum: problem.values.maximum });
        }
        case ProblemCode.TooManyOfDish: {
            const { dish, maximum } = problem.values;
            return shop('dishMaximum', { maximum, name: dish.name });
        }
        case ProblemCode.TooHeavy: {
            return shop('weightMaximum', { maximum: problem.values.maximumKg });
        }
        case ProblemCode.TooManyAttempts: {
            return shop('tooMany');
        }
        case ProblemCode.CouponUnknown: {
            return shop('coupon.unknown', { code: problem.values.code });
        }
        case ProblemCode.CouponExpired: {
            const { code, moment } = problem.values;
            return moment === CouponMoment.Before
                ? shop('coupon.notYet', { code })
                : shop('coupon.expired', { code });
        }
        case ProblemCode.CouponMinimum: {
            const { amountCents, code } = problem.values;
            return shop('coupon.minimum', {
                amount: amountText(amountCents, { locale }),
                code,
            });
        }
        case ProblemCode.CouponMaximum: {
            const { amountCents, code } = problem.values;
            return shop('coupon.maximum', {
                amount: amountText(amountCents, { locale }),
                code,
            });
        }
        case ProblemCode.CouponUsed: {
            return shop('coupon.used', { code: problem.values.code });
        }
        case ProblemCode.CouponStandsAlone: {
            return shop('coupon.standsAlone', { code: problem.values.code });
        }
        case ProblemCode.CouponNotForThese: {
            return shop('coupon.notForThese', { code: problem.values.code });
        }
        case ProblemCode.CouponNotForAll: {
            return shop('coupon.notForAll', { code: problem.values.code });
        }
        case ProblemCode.CouponNotOnOffer: {
            return shop('coupon.notOnOffer', { code: problem.values.code });
        }
        case ProblemCode.CouponEmail: {
            return shop('coupon.email', { code: problem.values.code });
        }
        case ProblemCode.CouponAlreadyAdded: {
            return shop('coupon.alreadyAdded', { code: problem.values.code });
        }
        case ProblemCode.PointsTooFew:
        case ProblemCode.PointsMinimum:
        case ProblemCode.PointsMaximum: {
            return shop('points');
        }
        default: {
            return null;
        }
    }
}

export function shownCode(name: string): string {
    return name === POINTS_DISCOUNT ? name : name.toUpperCase();
}

function standsAloneText(
    gone: string,
    alone: string,
    { shop }: ShopWords,
): string {
    if (gone === POINTS_DISCOUNT) {
        return shop('couponGone.points', { code: alone });
    }
    return gone.toUpperCase() === alone.toUpperCase()
        ? shop('couponGone.sameCode', { code: gone })
        : shop('couponGone.otherCode', { code: gone, other: alone });
}

export function removedCouponText(
    code: string,
    problem: ShopProblem,
    words: ShopWords,
): string {
    const { locale, shop } = words;
    if (problem.code === ProblemCode.CouponMinimum) {
        return shop('couponGone.minimum', {
            amount: amountText(problem.values.amountCents, { locale }),
            code,
        });
    }
    if (problem.code === ProblemCode.CouponStandsAlone) {
        return standsAloneText(code, problem.values.code, words);
    }
    const reason = cartProblemText(problem, words);
    return reason === null
        ? shop('couponGone.gone', { code })
        : shop('couponGone.reason', { code, reason });
}

export function removedWelcomeText(
    problem: ShopProblem,
    { locale, shop }: ShopWords,
): string {
    switch (problem.code) {
        case ProblemCode.CouponMinimum: {
            return shop('welcome.minimum', {
                amount: amountText(problem.values.amountCents, { locale }),
            });
        }
        case ProblemCode.CouponUsed: {
            return shop('welcome.firstOrder');
        }
        case ProblemCode.CouponStandsAlone: {
            return shop('welcome.standsAlone', { code: problem.values.code });
        }
        default: {
            return shop('welcome.removed');
        }
    }
}
