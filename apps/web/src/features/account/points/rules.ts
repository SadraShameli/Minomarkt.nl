import { AmountLook, amountText } from '@minomarkt/shared/amounts';
import { dateText, numberText } from '@minomarkt/shared/format';
import type { OwnPoints } from '@minomarkt/shared/shapes/account';
import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';
import type { Locale } from '@minomarkt/shared/values/locale';
import { PointsExpiry } from '@minomarkt/shared/values/order';

import { DrawingName } from '~/components/drawings/names';
import type { AccountTexts } from '~/features/account/account-texts';

import {
    discountCents,
    isRedeemable,
    pointsGoal,
    worthCents,
} from './goal';

const HUNDREDTHS_IN_CENT = 100;
const EURO_CENTS = 100;

export interface PointsStep {
    readonly drawing: DrawingName;
    readonly text: string;
    readonly title: string;
}

function sentences(...parts: readonly (string | null)[]): string {
    return parts.filter((part) => part !== null).join(' ');
}

export function earningText(
    t: AccountTexts,
    { earnRate }: PointsForSite,
    locale: Locale,
): string {
    return t('points.earning', {
        count: earnRate,
        euro: amountText(EURO_CENTS, { locale, look: AmountLook.Short }),
        rate: numberText(earnRate, undefined, locale),
    });
}

export function goalText(
    t: AccountTexts,
    balance: number,
    settings: PointsForSite,
    locale: Locale,
): string | null {
    if (!isRedeemable(settings)) {
        return null;
    }
    const { missing, rewardCents } = pointsGoal(balance, settings);
    if (missing > 0) {
        return rewardCents > 0
            ? t('points.toGoReward', {
                  count: missing,
                  reward: amountText(rewardCents, { locale }),
              })
            : t('points.toGo', { count: missing });
    }
    if (balance <= 0) {
        return null;
    }
    const discount = discountCents(balance, settings);
    return discount > 0
        ? t('points.enoughFor', { discount: amountText(discount, { locale }) })
        : t('points.enough');
}

export function pointsTileText(
    t: AccountTexts,
    balance: number,
    settings: PointsForSite,
    locale: Locale,
): string | null {
    const { missing, rewardCents } = pointsGoal(balance, settings);
    if (missing > 0 && rewardCents > 0) {
        return t('overview.tiles.pointsToGo', {
            count: missing,
            reward: amountText(rewardCents, { locale }),
        });
    }
    const worth = worthCents(balance, settings);
    return worth > 0
        ? t('overview.tiles.pointsWorth', {
              worth: amountText(worth, { locale }),
          })
        : null;
}

function minimumText(
    t: AccountTexts,
    settings: PointsForSite,
    locale: Locale,
): string | null {
    const { rewardCents, target } = pointsGoal(0, settings);
    if (target === 0) {
        return null;
    }
    return rewardCents > 0
        ? t('points.steps.redeem.minimumReward', {
              count: target,
              reward: amountText(rewardCents, { locale }),
          })
        : t('points.steps.redeem.minimum', { count: target });
}

function redeemingText(
    t: AccountTexts,
    settings: PointsForSite,
    locale: Locale,
): string {
    const worth = amountText(
        settings.pointValueHundredths / HUNDREDTHS_IN_CENT,
        { locale, look: AmountLook.Exact },
    );
    return sentences(
        minimumText(t, settings, locale),
        t('points.steps.redeem.worth', { worth }),
        t('points.steps.redeem.text'),
    );
}

export function pointsSteps(
    t: AccountTexts,
    settings: PointsForSite,
    locale: Locale,
): PointsStep[] {
    return [
        {
            drawing: DrawingName.Coin,
            text: sentences(
                earningText(t, settings, locale),
                t('points.steps.earn.deposit'),
            ),
            title: t('points.steps.earn.title'),
        },
        {
            drawing: DrawingName.Bag,
            text: t('points.steps.collect.text'),
            title: t('points.steps.collect.title'),
        },
        ...(isRedeemable(settings)
            ? [
                  {
                      drawing: DrawingName.AccountPhone,
                      text: redeemingText(t, settings, locale),
                      title: t('points.steps.redeem.title'),
                  },
              ]
            : []),
    ];
}

function expiryText(
    t: AccountTexts,
    { expiry, expiryDays }: PointsForSite,
): string {
    switch (expiry) {
        case PointsExpiry.Never: {
            return t('points.expiry.never');
        }
        case PointsExpiry.Rolling: {
            return t('points.expiry.rolling', { count: expiryDays });
        }
        case PointsExpiry.Inactivity: {
            return t('points.expiry.inactivity', { count: expiryDays });
        }
    }
}

export function conditionsText(
    t: AccountTexts,
    settings: PointsForSite,
    next: OwnPoints['nextExpiry'],
    locale: Locale,
): string {
    return sentences(
        expiryText(t, settings),
        next &&
            t('points.expiresNext', {
                count: next.points,
                date: dateText(next.day, locale),
            }),
        settings.reverseOnCancel ? t('points.reversedWithOrder') : null,
    );
}
