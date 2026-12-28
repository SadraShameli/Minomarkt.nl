import {
    Direction,
    directionOf,
    type Locale,
} from '@minomarkt/shared/values/locale';

export function forwardOf(locale: Locale): -1 | 1 {
    return directionOf(locale) === Direction.RightToLeft ? -1 : 1;
}
