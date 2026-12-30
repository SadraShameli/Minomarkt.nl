import { dayOf } from '@minomarkt/shared/dates';
import type { Id, Moment } from '@minomarkt/shared/shapes/basics';
import type { Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import { differenceInCalendarDays, parseISO } from 'date-fns';

import { DrawingName } from '~/components/drawings/names';
import { drawingOfDish } from '~/features/search/page/dish-drawing';

export const OfferPeriod = {
    Day: 'day',
    Month: 'month',
    Week: 'week',
} as const;

export type OfferPeriod = (typeof OfferPeriod)[keyof typeof OfferPeriod];

const LONGEST_WEEK = 14;
const MOST_COMING = 3;
const PERIODS = [OfferPeriod.Day, OfferPeriod.Week, OfferPeriod.Month] as const;

export type OfferDish = Pick<
    Dish,
    'address' | 'availability' | 'id' | 'localAddress' | 'name' | 'photo'
>;

export interface ShownOffer {
    readonly dish: OfferDish;
    readonly drawing: DrawingName;
    readonly endsAt: Moment | null;
    readonly isRunning: boolean;
    readonly key: Id;
    readonly percentHundredths: number | null;
    readonly period: OfferPeriod;
    readonly priceCents: number;
    readonly startsAt: Moment | null;
    readonly wasCents: number | null;
}

export function lastDayOf(endsAt: Moment): string {
    return dayOf(new Date(Date.parse(endsAt) - 1));
}

export function daysBetween(from: string, to: string): number {
    return differenceInCalendarDays(parseISO(to), parseISO(from));
}

export function periodOf({
    endsAt,
    startsAt,
}: Pick<ShownOffer, 'endsAt' | 'startsAt'>): OfferPeriod {
    if (startsAt === null || endsAt === null) {
        return OfferPeriod.Month;
    }
    const days = daysBetween(dayOf(new Date(startsAt)), lastDayOf(endsAt)) + 1;
    if (days <= 1) {
        return OfferPeriod.Day;
    }
    return days <= LONGEST_WEEK ? OfferPeriod.Week : OfferPeriod.Month;
}

function percentOf(priceCents: number, wasCents: number | null) {
    return wasCents === null
        ? null
        : Math.floor(((wasCents - priceCents) * 100) / wasCents) * 100;
}

export function shownOffers(
    {
        categories,
        dishes,
        offers,
    }: Pick<Menu, 'categories' | 'dishes' | 'offers'>,
    now: Date,
): ShownOffer[] {
    return offers.flatMap(({ dishId, endsAt, startsAt, ...price }) => {
        const dish = dishes.find(({ id }) => id === dishId);
        const isOver = endsAt !== null && new Date(endsAt) <= now;
        if (dish === undefined || dish.hiddenFromList || isOver) {
            return [];
        }
        const wasCents =
            price.wasCents === null
                ? null
                : price.wasCents + dish.requiredCents;
        const priceCents = price.priceCents + dish.requiredCents;
        return [
            {
                dish: {
                    address: dish.address,
                    availability: dish.availability,
                    id: dish.id,
                    localAddress: dish.localAddress,
                    name: dish.name,
                    photo: dish.photo,
                },
                drawing: drawingOfDish(dish, categories),
                endsAt,
                isRunning: startsAt === null || new Date(startsAt) <= now,
                key: `${dishId} ${startsAt ?? ''}`,
                percentHundredths: percentOf(priceCents, wasCents),
                period: periodOf({ endsAt, startsAt }),
                priceCents,
                startsAt,
                wasCents,
            },
        ];
    });
}

export function runningOffers(offers: readonly ShownOffer[]): ShownOffer[] {
    return offers
        .filter(({ isRunning }) => isRunning)
        .toSorted(
            (one, other) =>
                PERIODS.indexOf(one.period) - PERIODS.indexOf(other.period),
        );
}

export function comingOffers(offers: readonly ShownOffer[]): ShownOffer[] {
    const coming = offers.filter(({ isRunning }) => !isRunning);
    const isNextOfPeriod = (offer: ShownOffer): boolean =>
        coming.find(({ period }) => period === offer.period) === offer;
    const chosen = new Set(
        [
            ...coming.filter(isNextOfPeriod),
            ...coming.filter((offer) => !isNextOfPeriod(offer)),
        ].slice(0, MOST_COMING),
    );
    return coming.filter((offer) => chosen.has(offer));
}

const WELCOME_DRAWINGS = [
    DrawingName.Burger,
    DrawingName.DishPizza,
    DrawingName.DishWrap,
] as const;

export function welcomeDrawing(offers: readonly ShownOffer[]): DrawingName {
    return (
        WELCOME_DRAWINGS.find((name) =>
            offers.every(({ drawing }) => drawing !== name),
        ) ?? DrawingName.Burger
    );
}
