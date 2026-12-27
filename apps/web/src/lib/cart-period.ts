import type { CartDays } from '@minomarkt/shared/cart-days';

import type { Translator } from './i18n/translator';

export function cartPeriod(
    { cartDays, cartDaysAccount }: CartDays,
    t: Translator<'common'>,
): string {
    return cartDays === cartDaysAccount
        ? t('period.same', { days: cartDays })
        : t('period.both', { accountDays: cartDaysAccount, days: cartDays });
}
