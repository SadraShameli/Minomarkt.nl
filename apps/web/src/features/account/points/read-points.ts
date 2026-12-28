import 'server-only';

import { amountText } from '@minomarkt/shared/amounts';
import { dateText } from '@minomarkt/shared/format';
import { isolated } from '@minomarkt/shared/isolated';
import type {
    OwnPoints,
    PointsQuestion,
} from '@minomarkt/shared/shapes/account';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';
import type { Locale } from '@minomarkt/shared/values/locale';
import { getLocale, getTranslations } from 'next-intl/server';

import type { AccountTexts } from '~/features/account/account-texts';
import { orderNumberText } from '~/features/account/order-number';
import { readOwnPoints, readSettings } from '~/server/shop';

import { pointsGoal, worthCents } from './goal';
import { lastPage, pointsChoices, pointsListAddress } from './points-list';
import { conditionsText, goalText } from './rules';
import type { ShownPoints } from './shown-points';

type Entry = OwnPoints['entries'][number];

const MINUS = '–';

function signedPoints(points: number, locale: Locale): string {
    if (points === 0) {
        return '0';
    }
    return isolated(
        points > 0 ? `+${points}` : `${MINUS}${Math.abs(points)}`,
        locale,
    );
}

function signedAmount(cents: number, locale: Locale): string {
    return isolated(
        `${cents < 0 ? MINUS : ''}${amountText(Math.abs(cents), { locale })}`,
        locale,
    );
}

function showEntry(
    t: AccountTexts,
    { at, id, kind, orderNumber, pending, points, valueCents }: Entry,
    hasValue: boolean,
    locale: Locale,
): ShownPoints['entries'][number] {
    return {
        at: pending ? t('points.table.afterPickup') : dateText(at, locale),
        id,
        kind: pending ? null : kind,
        order:
            orderNumber === null
                ? null
                : {
                      number: orderNumber,
                      text: t('orders.number', {
                          number: orderNumberText(orderNumber, locale),
                      }),
                  },
        points: signedPoints(points, locale),
        title: t(`points.kinds.${pending ? 'pending' : kind}`),
        value: hasValue ? signedAmount(valueCents, locale) : '',
    };
}

function worthText(
    t: AccountTexts,
    balance: number,
    worth: number,
    locale: Locale,
): string | null {
    if (balance < 0) {
        return t('points.negative');
    }
    return worth > 0
        ? t('points.worth', { worth: amountText(worth, { locale }) })
        : null;
}

export function showOpening(
    t: AccountTexts,
    balance: number,
    settings: PointsForSite,
    locale: Locale,
): ShownPoints['opening'] {
    const { reached, slices, target } = pointsGoal(balance, settings);
    return {
        balance,
        goal: goalText(t, balance, settings, locale),
        progress:
            target > 0
                ? {
                      label: t('points.progress'),
                      reached,
                      target,
                      text: t('points.progressValue', { balance, target }),
                  }
                : null,
        slices,
        unit: t('points.unit', { count: balance }),
        worth: worthText(t, balance, worthCents(balance, settings), locale),
    };
}

async function readClosestPage(question: PointsQuestion) {
    const own = await readOwnPoints(question);
    if (isProblem(own)) {
        return own;
    }
    const page = Math.min(question.page, lastPage(own.total));
    if (page === question.page) {
        return { own, page };
    }
    const closest = await readOwnPoints({ ...question, page });
    return isProblem(closest) ? closest : { own: closest, page };
}

export async function readShownPoints(
    question: PointsQuestion,
): Promise<Refusal | ShownPoints> {
    const [closest, settings, common, locale, t] = await Promise.all([
        readClosestPage(question),
        readSettings(),
        getTranslations('common'),
        getLocale(),
        getTranslations('account'),
    ]);
    if (isProblem(closest)) {
        return closest;
    }
    if (isProblem(settings)) {
        return settings;
    }
    const {
        own: { balance, entries, nextExpiry, total },
        page,
    } = closest;
    const { points } = settings;
    const { kind } = question;
    const worth = worthCents(balance, points);
    const hasValue = points.pointValueHundredths > 0;

    return {
        balance: isolated(String(balance), locale),
        conditions: conditionsText(t, points, nextExpiry, locale),
        entries: entries.map((entry) => showEntry(t, entry, hasValue, locale)),
        list: {
            advice: t('frame.otherFilter'),
            choices: pointsChoices(t, kind),
            clearLabel: common('clearFilters'),
            count: t('points.count', { count: total }),
            hasNone: total === 0 && kind === null,
            isFiltered: kind !== null,
            page,
            pageAddresses: Array.from({ length: lastPage(total) }, (_, place) =>
                pointsListAddress({ kind, page: place + 1 }),
            ),
            word: '',
        },
        opening: showOpening(t, balance, points, locale),
        worth: worth > 0 ? amountText(worth, { locale }) : '',
    };
}
