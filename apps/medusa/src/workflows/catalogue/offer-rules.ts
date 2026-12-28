import type { AuthenticatedMedusaRequest } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    MedusaError,
    Modules,
    PriceListStatus,
    PriceListType,
} from '@medusajs/framework/utils';
import { problemText } from '@minomarkt/emails/lib/problem-texts';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readProblem, throwProblem } from '~/lib/problem';
import { requireStaff } from '~/modules/staff/access/require-staff';

import { readDishVariantIds } from './dish-variant';
import {
    isOver,
    type OfferDays,
    type OfferList,
    type OfferPrice,
    readOffersOfVariants,
} from './offer-rows';
import { asStaff, type CatalogueAct } from './staff-work';
import { readMedusaPrices } from './write-price-change';

const CURRENCY = 'eur';
const NAME_BORDER = ':';

const OfferFault = {
    Amount: 'amount',
    Currency: 'currency_code',
    Double: 'double',
    End: 'ends_at',
    Limits: 'limits',
    NoPrice: 'no_price',
    NotADish: 'variant_id',
    Rules: 'rules',
    TooHigh: 'too_high',
    Type: 'type',
} as const;

type OfferFault = (typeof OfferFault)[keyof typeof OfferFault];

const SENTENCES: Readonly<Record<OfferFault, (dish: string) => string>> = {
    [OfferFault.Amount]: () =>
        'Vul bij elk gerecht een bedrag boven nul in, in hele centen.',
    [OfferFault.Currency]: () => 'Vul alleen een prijs in euro in.',
    [OfferFault.Double]: (dish) =>
        `${dish} staat twee keer in deze aanbieding.`,
    [OfferFault.End]: () => 'Het einde moet na het begin liggen.',
    [OfferFault.Limits]: () =>
        'Een aanbieding heeft één prijs voor iedereen, zonder aantallen of regio’s.',
    [OfferFault.NoPrice]: (dish) =>
        `${dish} heeft nog geen gewone prijs. Vul die eerst in.`,
    [OfferFault.NotADish]: () =>
        'Een aanbieding kan alleen voor gerechten, niet voor pakketten of keuzes.',
    [OfferFault.Rules]: () =>
        'Een aanbieding geldt voor iedereen. Haal de klantgroep weg.',
    [OfferFault.TooHigh]: (dish) =>
        `De aanbieding voor ${dish} moet lager zijn dan de gewone prijs.`,
    [OfferFault.Type]: () =>
        'Kies het type aanbieding. Een overschrijving kan niet.',
};

interface OfferDish {
    readonly id: string;
    readonly name: string;
}

function refuseOffer(fault: OfferFault, dish = ''): never {
    return throwProblem(ProblemCode.DetailsMissing, {
        fields: [
            {
                fault: DetailFault.Invalid,
                field: dish === '' ? fault : [fault, dish].join(NAME_BORDER),
            },
        ],
    });
}

export function sentenceOfOffer(problem: ShopProblem): string {
    if (problem.code === ProblemCode.StillUsed) {
        const [dish, other] = problem.values.by;
        return dish && other
            ? `${dish.name} heeft in deze dagen al de aanbieding “${other.name}”.`
            : problemText(problem);
    }
    if (problem.code !== ProblemCode.DetailsMissing) {
        return problemText(problem);
    }
    const [field = ''] = problem.values.fields.map((one) => one.field);
    const [name = '', ...dish] = field.split(NAME_BORDER);
    const fault = Object.values(OfferFault).find((one) => one === name);
    return fault === undefined
        ? problemText(problem)
        : SENTENCES[fault](dish.join(NAME_BORDER));
}

async function withOfferSentence<Result>(
    work: () => Promise<Result>,
): Promise<Result> {
    try {
        return await work();
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            throw error;
        }
        throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            sentenceOfOffer(problem),
        );
    }
}

export async function asOfferWork<Result>(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    subject: string | null,
    run: (act: CatalogueAct) => Promise<Result>,
): Promise<Result> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    return withOfferSentence(() =>
        asStaff(
            scope,
            person,
            { action: StaffAction.CatalogueEdit, subject },
            run,
        ),
    );
}

export function isSameDays(one: OfferDays, other: OfferDays): boolean {
    const startsBeforeEnd = (first: OfferDays, second: OfferDays): boolean =>
        first.startsAt === null ||
        second.endsAt === null ||
        first.startsAt < second.endsAt;
    return startsBeforeEnd(one, other) && startsBeforeEnd(other, one);
}

function requireShape(list: OfferList, prices: readonly OfferPrice[]): void {
    if (list.type !== PriceListType.SALE) {
        refuseOffer(OfferFault.Type);
    }
    if (list.hasRules) {
        refuseOffer(OfferFault.Rules);
    }
    if (
        list.startsAt !== null &&
        list.endsAt !== null &&
        list.endsAt <= list.startsAt
    ) {
        refuseOffer(OfferFault.End);
    }
    for (const { cents, currency, hasLimits } of prices) {
        if (hasLimits) {
            refuseOffer(OfferFault.Limits);
        }
        if (currency.toLowerCase() !== CURRENCY) {
            refuseOffer(OfferFault.Currency);
        }
        if (cents === null || cents <= 0) {
            refuseOffer(OfferFault.Amount);
        }
    }
}

export async function readDishesOfVariants(
    scope: MedusaContainer,
    variantIds: readonly string[],
): Promise<ReadonlyMap<string, OfferDish>> {
    if (variantIds.length === 0) {
        return new Map();
    }
    const variants = await scope
        .resolve(Modules.PRODUCT)
        .listProductVariants(
            { id: [...new Set(variantIds)] },
            { relations: ['product'], take: null },
        );
    const ownVariantIds = await readDishVariantIds(
        scope,
        variants.flatMap(({ product_id }) => product_id ?? []),
    );
    return new Map(
        variants.flatMap(({ id, product, product_id }) =>
            product && product_id && ownVariantIds.get(product_id) === id
                ? [[id, { id: product_id, name: product.title }] as const]
                : [],
        ),
    );
}

async function requireFreeDays(
    scope: MedusaContainer,
    list: OfferList,
    dishes: ReadonlyMap<string, OfferDish>,
    now: Date,
): Promise<void> {
    const others = await readOffersOfVariants(scope, [...dishes.keys()]);
    const other = others.find(
        (offer) =>
            offer.list.id !== list.id &&
            offer.list.status === PriceListStatus.ACTIVE &&
            offer.list.type === PriceListType.SALE &&
            !isOver(offer.list, now) &&
            isSameDays(offer.list, list),
    );
    const dish = dishes.get(other?.variantId ?? '');
    if (other && dish) {
        throwProblem(ProblemCode.StillUsed, {
            by: [dish, { id: other.list.id, name: other.list.title }],
        });
    }
}

export async function requireOffer(
    scope: MedusaContainer,
    list: OfferList,
    prices: readonly OfferPrice[],
    now: Date,
): Promise<ReadonlyMap<string, OfferDish>> {
    requireShape(list, prices);
    const variantIds = prices.map(({ variantId }) => variantId);
    const dishes = await readDishesOfVariants(scope, variantIds);
    if (isOver(list, now)) {
        return dishes;
    }
    const normal = await readMedusaPrices(scope, [...dishes.keys()], now);
    for (const [place, { cents, variantId }] of prices.entries()) {
        const dish = dishes.get(variantId);
        if (!dish) {
            return refuseOffer(OfferFault.NotADish);
        }
        if (variantIds.indexOf(variantId) !== place) {
            refuseOffer(OfferFault.Double, dish.name);
        }
        const price = normal.get(variantId);
        if (!price) {
            return refuseOffer(OfferFault.NoPrice, dish.name);
        }
        if (cents !== null && cents >= price.priceCents) {
            refuseOffer(OfferFault.TooHigh, dish.name);
        }
    }
    await requireFreeDays(scope, list, dishes, now);
    return dishes;
}
