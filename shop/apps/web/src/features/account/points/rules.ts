import { momentOf } from '@minomarkt/shared/dates';
import type { OwnPoints } from '@minomarkt/shared/shapes/account';
import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';
import { PointsExpiry } from '@minomarkt/shared/values/order';

import { DrawingName } from '~/components/drawings';
import { amountText } from '~/lib/dutch';

import { longDateText } from '../dates';
import { discountCents, isRedeemable, pointsGoal } from './goal';

const HUNDREDTHS_IN_EURO = 10_000;

const rate = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 2 });
const exactEuros = new Intl.NumberFormat('nl-NL', {
    currency: 'EUR',
    maximumFractionDigits: 4,
    minimumFractionDigits: 2,
    style: 'currency',
});

export interface PointsStep {
    readonly drawing: DrawingName;
    readonly text: string;
    readonly title: string;
}

function pointsWord(points: number): string {
    return points === 1 ? 'punt' : 'punten';
}

function sentences(...parts: readonly (string | null)[]): string {
    return parts.filter((part) => part !== null).join(' ');
}

export function earningText({ earnRate }: PointsForSite): string {
    return `Je spaart ${rate.format(earnRate)} ${pointsWord(earnRate)} per €1.`;
}

export function goalText(
    balance: number,
    settings: PointsForSite,
): string | null {
    if (!isRedeemable(settings)) {
        return null;
    }
    const { missing, rewardCents } = pointsGoal(balance, settings);
    if (missing > 0) {
        const reward = rewardCents > 0 ? `${amountText(rewardCents)} ` : '';
        return `Nog ${missing} ${pointsWord(missing)} tot ${reward}korting.`;
    }
    if (balance <= 0) {
        return null;
    }
    const discount = discountCents(balance, settings);
    return discount > 0
        ? `Je kunt nu ${amountText(discount)} korting inwisselen bij het afrekenen.`
        : 'Je hebt genoeg punten voor korting. Wissel ze in bij het afrekenen.';
}

function minimumText(settings: PointsForSite): string | null {
    const { rewardCents, target } = pointsGoal(0, settings);
    if (target === 0) {
        return null;
    }
    const reward = rewardCents > 0 ? `${amountText(rewardCents)} ` : '';
    return `Vanaf ${target} ${pointsWord(target)} krijg je ${reward}korting.`;
}

function redeemingText(settings: PointsForSite): string {
    const value = settings.pointValueHundredths / HUNDREDTHS_IN_EURO;
    return sentences(
        minimumText(settings),
        `Elk punt is ${exactEuros.format(value)} waard.`,
        'Je wisselt ze in bij het afrekenen.',
    );
}

export function pointsSteps(settings: PointsForSite): PointsStep[] {
    return [
        {
            drawing: DrawingName.Coin,
            text: sentences(
                earningText(settings),
                'Statiegeld telt niet mee.',
            ),
            title: 'Spaar bij elke bestelling',
        },
        {
            drawing: DrawingName.Bag,
            text: 'Je punten worden bijgeschreven na afhalen.',
            title: 'Haal je bestelling op',
        },
        ...(isRedeemable(settings)
            ? [
                  {
                      drawing: DrawingName.AccountPhone,
                      text: redeemingText(settings),
                      title: 'Wissel ze in',
                  },
              ]
            : []),
    ];
}

function expiryText({ expiry, expiryDays }: PointsForSite): string {
    const days = `${expiryDays} ${expiryDays === 1 ? 'dag' : 'dagen'}`;
    switch (expiry) {
        case PointsExpiry.Never:
            return 'Je punten vervallen niet.';
        case PointsExpiry.Rolling:
            return `Je punten vervallen ${days} nadat je ze hebt gespaard.`;
        case PointsExpiry.Inactivity:
            return `Je punten vervallen na ${days} zonder nieuwe punten of korting.`;
    }
}

function nextExpiryText(next: OwnPoints['nextExpiry']): string | null {
    if (next === null) {
        return null;
    }
    const { day, points } = next;
    const date = longDateText(momentOf(day, '12:00').toISOString());
    return `${points} ${pointsWord(points)} ${points === 1 ? 'vervalt' : 'vervallen'} op ${date}.`;
}

export function conditionsText(
    settings: PointsForSite,
    next: OwnPoints['nextExpiry'],
): string {
    return sentences(
        expiryText(settings),
        nextExpiryText(next),
        settings.reverseOnCancel
            ? 'Wordt een bestelling geannuleerd of terugbetaald, dan draaien we de punten terug.'
            : null,
    );
}
