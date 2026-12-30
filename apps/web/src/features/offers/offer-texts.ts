import { dayOf } from '@minomarkt/shared/dates';
import { dayMonthText, dayWithoutYearText } from '@minomarkt/shared/format';
import type { Locale } from '@minomarkt/shared/values/locale';

import type { Translator } from '~/lib/i18n/translator';

import { lastDayOf, OfferPeriod, type ShownOffer } from './shown-offer';

type Dated = Pick<ShownOffer, 'endsAt' | 'isRunning' | 'period' | 'startsAt'>;

const MONTH_LENGTH = 7;
const DAY_START = 8;

export function whenText(
    { isRunning, period, startsAt }: Dated,
    t: Translator<'offers'>,
    locale: Locale,
): string {
    return isRunning || startsAt === null
        ? t(`period.${period}`)
        : t('from', { date: dayMonthText(startsAt, locale) });
}

export function rangeText(
    offer: Dated,
    t: Translator<'offers'>,
    locale: Locale,
): string {
    const { endsAt, isRunning, startsAt } = offer;
    if (isRunning || startsAt === null || endsAt === null) {
        return whenText(offer, t, locale);
    }
    const first = dayOf(new Date(startsAt));
    const last = lastDayOf(endsAt);
    if (first === last) {
        return dayMonthText(startsAt, locale);
    }
    const to = dayMonthText(`${last}T12:00:00Z`, locale);
    return first.slice(0, MONTH_LENGTH) === last.slice(0, MONTH_LENGTH)
        ? t('range', { day: Number(first.slice(DAY_START)), to })
        : t('rangeOfMonths', { from: dayMonthText(startsAt, locale), to });
}

export function validText(
    offer: Dated,
    t: Translator<'offers'>,
    locale: Locale,
): string {
    const { endsAt, isRunning, period } = offer;
    if (!isRunning) {
        return rangeText(offer, t, locale);
    }
    if (endsAt === null) {
        return '';
    }
    return period === OfferPeriod.Day
        ? t('today')
        : t('until', {
              date: dayWithoutYearText(
                  `${lastDayOf(endsAt)}T12:00:00Z`,
                  locale,
              ),
          });
}
