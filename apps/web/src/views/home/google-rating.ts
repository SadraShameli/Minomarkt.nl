import { numberText } from '@minomarkt/shared/format';
import type { Locale } from '@minomarkt/shared/values/locale';

const STARS = [0, 1, 2, 3, 4];
const STAR_LEFT = 2.33;
const STAR_WIDTH = 35.34;

export interface GoogleRating {
    readonly label: string;
    readonly starWidths: readonly number[];
}

export function googleRating(
    number: number | null,
    text: string,
    locale: Locale,
): GoogleRating | null {
    return number === null
        ? null
        : {
              label: `${numberText(number, undefined, locale)} ${text}`.trim(),
              starWidths: STARS.map((star) => {
                  const filled = Math.min(1, Math.max(0, number - star));
                  return Number((STAR_LEFT + STAR_WIDTH * filled).toFixed(2));
              }),
          };
}
