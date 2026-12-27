import {
    Direction,
    directionOf,
    type Locale,
} from '@minomarkt/shared/values/locale';

export function nameList(names: readonly string[], locale: Locale): string {
    return names.join(
        directionOf(locale) === Direction.RightToLeft ? '، ' : ', ',
    );
}
