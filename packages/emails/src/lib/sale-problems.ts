import { amountText } from '@minomarkt/shared/amounts';
import { dayText, shortMomentText } from '@minomarkt/shared/format';
import {
    CouponAddress,
    CouponMoment,
    ProblemCode,
} from '@minomarkt/shared/problems';
import type {
    ProblemValues,
    ShopProblem,
} from '@minomarkt/shared/shapes/problem';

function pieces(count: number): string {
    return count === 1 ? '1 stuk' : `${count} stuks`;
}

export const SALE_PROBLEM_TEXTS = {
    [ProblemCode.CartEmpty]: () =>
        'Er staan geen gerechten in deze bestelling.',
    [ProblemCode.InvalidPhone]: () => 'Dit telefoonnummer klopt niet.',
    [ProblemCode.InvalidEmail]: () => 'Dit e-mailadres klopt niet.',
    [ProblemCode.TimeFull]: ({ day, end, start }) =>
        `De afhaaltijd ${start}–${end} op ${dayText(day)} is vol.`,
    [ProblemCode.TimeNotOffered]: ({ day, end, start }) =>
        `De afhaaltijd ${start}–${end} op ${dayText(day)} kan niet worden gekozen.`,
    [ProblemCode.DayClosed]: ({ day }) =>
        `Op ${dayText(day)} is afhalen gesloten.`,
    [ProblemCode.PreorderOtherDay]: ({ day, dish }) =>
        `${dish.name} kan alleen worden afgehaald op ${dayText(day)}.`,
    [ProblemCode.PreorderTooLate]: ({ deadline, dish }) =>
        `${dish.name} kon worden besteld tot ${shortMomentText(deadline)}.`,
    [ProblemCode.NoTimeLeft]: () => 'Er is geen afhaaltijd meer vrij.',
    [ProblemCode.DishOff]: ({ dish }) =>
        `${dish.name} staat uit op de website.`,
    [ProblemCode.ChoiceOff]: ({ choice, dish }) =>
        `${choice.name} bij ${dish.name} staat uit op de website.`,
    [ProblemCode.ChoiceRequired]: ({ dish, group }) =>
        `Kies nog ${group.name} bij ${dish.name}.`,
    [ProblemCode.ChoiceTooFew]: ({ dish, group, minimum }) =>
        `Kies minstens ${minimum} bij ${group.name} van ${dish.name}.`,
    [ProblemCode.ChoiceTooMany]: ({ dish, group, maximum }) =>
        `Kies hoogstens ${maximum} bij ${group.name} van ${dish.name}.`,
    [ProblemCode.NotEnoughStock]: ({ item, left }) =>
        left === 0
            ? `${item.name} is uitverkocht.`
            : `Van ${item.name} zijn er nog ${pieces(left)}.`,
    [ProblemCode.HasYourAllergen]: ({ allergens, dish }) =>
        `Let op: ${dish.name} bevat ${allergens.map(({ name }) => name).join(', ')}.`,
    [ProblemCode.PackageIncomplete]: ({ package: { name } }) =>
        `Het pakket ${name} is niet compleet.`,
    [ProblemCode.DishGone]: ({ dish }) => `${dish.name} bestaat niet meer.`,
    [ProblemCode.LineGone]: () =>
        'Dit gerecht staat niet meer in de bestelling.',
    [ProblemCode.PackageGone]: () =>
        'Dit pakket staat niet meer in de bestelling.',
    [ProblemCode.TooManyItems]: ({ maximum }) =>
        `Er passen hoogstens ${pieces(maximum)} in een bestelling.`,
    [ProblemCode.TooManyOfDish]: ({ dish, maximum }) =>
        `Van ${dish.name} kunnen er hoogstens ${pieces(maximum)} in een bestelling.`,
    [ProblemCode.TooHeavy]: ({ maximumKg }) =>
        `Deze bestelling is zwaarder dan ${maximumKg} kg.`,
    [ProblemCode.CouponUnknown]: ({ code }) =>
        `De kortingscode ${code} bestaat niet.`,
    [ProblemCode.CouponExpired]: ({ code, moment }) =>
        moment === CouponMoment.Before
            ? `De kortingscode ${code} geldt nog niet.`
            : `De kortingscode ${code} is verlopen.`,
    [ProblemCode.CouponMinimum]: ({ amountCents, code }) =>
        `De kortingscode ${code} geldt vanaf ${amountText(amountCents)}.`,
    [ProblemCode.CouponMaximum]: ({ amountCents, code }) =>
        `De kortingscode ${code} geldt tot ${amountText(amountCents)}.`,
    [ProblemCode.CouponUsed]: ({ code }) =>
        `De kortingscode ${code} is al gebruikt.`,
    [ProblemCode.CouponStandsAlone]: ({ code }) =>
        `De kortingscode ${code} kan niet samen met een andere code.`,
    [ProblemCode.CouponNotForThese]: ({ code }) =>
        `De kortingscode ${code} geldt niet voor deze gerechten.`,
    [ProblemCode.CouponNotForAll]: ({ code }) =>
        `De kortingscode ${code} geldt niet voor alle gerechten in deze bestelling.`,
    [ProblemCode.CouponNotOnOffer]: ({ code }) =>
        `De kortingscode ${code} geldt niet voor gerechten in de aanbieding.`,
    [ProblemCode.CouponEmail]: ({ address, code }) =>
        address === CouponAddress.Missing
            ? `Voor de kortingscode ${code} is een e-mailadres nodig.`
            : `De kortingscode ${code} hoort bij een ander e-mailadres.`,
    [ProblemCode.CouponAlreadyAdded]: ({ code }) =>
        `De kortingscode ${code} bestaat al of is al toegevoegd.`,
    [ProblemCode.PointsTooFew]: ({ balance }) =>
        `Deze klant heeft te weinig punten. Het saldo is ${balance}.`,
    [ProblemCode.PointsMinimum]: ({ minimum }) =>
        `Er zijn minstens ${minimum} punten nodig.`,
    [ProblemCode.PointsMaximum]: ({ maximum }) =>
        `Er kunnen hoogstens ${maximum} punten worden gebruikt.`,
    [ProblemCode.PaymentNotPossible]: () =>
        'Deze manier van betalen kan nu niet.',
} as const satisfies {
    readonly [Code in ProblemCode]?: (values: ProblemValues<Code>) => string;
};

type SaleCode = keyof typeof SALE_PROBLEM_TEXTS;

export type SaleProblem = Extract<ShopProblem, { code: SaleCode }>;

export function isSaleProblem(problem: ShopProblem): problem is SaleProblem {
    return Object.hasOwn(SALE_PROBLEM_TEXTS, problem.code);
}

export function saleProblemText({ code, values }: SaleProblem): string {
    const write = SALE_PROBLEM_TEXTS[code] as (
        known: SaleProblem['values'],
    ) => string;
    return write(values);
}
