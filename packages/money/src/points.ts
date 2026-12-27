import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';
import { PointsMaximum, PointsRounding } from '@minomarkt/shared/values/order';

import { toWholeParts } from './cents.ts';
import { Rounding, shareOf, WHOLE_IN_HUNDREDTHS } from './divide.ts';

const HUNDREDTHS_IN_CENT = 100;
const RATE_DECIMALS = 1;
const TENTHS_PER_CENT_IN_POINT = 1000;
const PERCENT_DECIMALS = 2;
const MILLIONTHS = 1_000_000;

export type PointsLimit =
    | { kind: typeof PointsMaximum.None }
    | { kind: typeof PointsMaximum.Percent; percentHundredths: number }
    | { kind: typeof PointsMaximum.Fixed; amountCents: number };

export type PointsRules = {
    earnRateTenths: number;
    rounding: PointsRounding;
    valueHundredths: number;
    minimumPoints: number;
    maximum: PointsLimit;
};

export type PointsBalance = { earned: number; spent: number };

function readMaximum(settings: PointsForSite): PointsLimit {
    switch (settings.maximumKind) {
        case PointsMaximum.None: {
            return { kind: PointsMaximum.None };
        }
        case PointsMaximum.Percent: {
            return {
                kind: PointsMaximum.Percent,
                percentHundredths: toWholeParts(
                    settings.maximumValue,
                    PERCENT_DECIMALS,
                ),
            };
        }
        case PointsMaximum.Fixed: {
            return {
                kind: PointsMaximum.Fixed,
                amountCents: settings.maximumValue,
            };
        }
    }
}

export function readPointsRules(settings: PointsForSite): PointsRules {
    return {
        earnRateTenths: settings.enabled
            ? toWholeParts(settings.earnRate, RATE_DECIMALS)
            : 0,
        rounding: settings.rounding,
        valueHundredths: settings.enabled ? settings.pointValueHundredths : 0,
        minimumPoints: settings.minimumPoints,
        maximum: readMaximum(settings),
    };
}

export function worthOfPoints(points: number, valueHundredths: number): number {
    return shareOf(points, valueHundredths, HUNDREDTHS_IN_CENT, Rounding.Down);
}

function maximumCents(goodsCents: number, maximum: PointsLimit): number {
    switch (maximum.kind) {
        case PointsMaximum.None: {
            return goodsCents;
        }
        case PointsMaximum.Percent: {
            return shareOf(
                goodsCents,
                maximum.percentHundredths,
                WHOLE_IN_HUNDREDTHS,
                Rounding.Down,
            );
        }
        case PointsMaximum.Fixed: {
            return maximum.amountCents;
        }
    }
}

export function pointsDiscount(
    points: number,
    goodsCents: number,
    rules: PointsRules,
): number {
    return points < rules.minimumPoints
        ? 0
        : discountOnOrder(points, goodsCents, rules, 0);
}

export function discountOnOrder(
    points: number,
    goodsCents: number,
    rules: PointsRules,
    centsOnOrder: number,
): number {
    return Math.min(
        worthOfPoints(points, rules.valueHundredths),
        Math.max(centsOnOrder, maximumCents(goodsCents, rules.maximum)),
    );
}

export function pointsSpent(
    discountCents: number,
    valueHundredths: number,
): number {
    return discountCents === 0
        ? 0
        : shareOf(
              discountCents,
              HUNDREDTHS_IN_CENT,
              valueHundredths,
              Rounding.Up,
          );
}

export function pointsEarned(paidCents: number, rules: PointsRules): number {
    return shareOf(
        Math.max(0, paidCents),
        rules.earnRateTenths,
        TENTHS_PER_CENT_IN_POINT,
        rules.rounding === PointsRounding.Round
            ? Rounding.HalfUp
            : Rounding.Down,
    );
}

export function pointsAfterRefund(
    { earned, spent }: PointsBalance,
    totalCents: number,
    refundedCents: number,
): PointsBalance {
    if (totalCents === 0) {
        return { earned, spent };
    }
    const keptMillionths =
        MILLIONTHS -
        shareOf(refundedCents, MILLIONTHS, totalCents, Rounding.HalfUp);
    const kept = (points: number): number =>
        shareOf(points, keptMillionths, MILLIONTHS, Rounding.HalfUp);
    return { earned: kept(earned), spent: kept(spent) };
}
