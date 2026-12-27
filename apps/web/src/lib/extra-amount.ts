import { amountText } from '@minomarkt/shared/amounts';
import { isolated } from '@minomarkt/shared/isolated';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';

export function discountText(cents: Cents, locale: Locale): string {
    return isolated(`-${amountText(cents, { locale })}`, locale);
}

export function extraAmountText(cents: Cents, locale: Locale): string {
    return isolated(`+${amountText(cents, { locale })}`, locale);
}
