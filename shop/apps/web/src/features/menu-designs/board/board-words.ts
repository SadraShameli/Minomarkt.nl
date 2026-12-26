import { DesignPurpose } from '../designs/design';
import { countWord, type Word, word } from '../words';
import {
    type BoardDesign,
    type BoardScreen,
    type DesignFacts,
    isForTv,
} from './screens';

const GROUP_WORDS: Readonly<Record<DesignPurpose, Word>> = {
    [DesignPurpose.Fold]: 'group_fold',
    [DesignPurpose.Print]: 'group_print',
    [DesignPurpose.Tv]: 'group_tv',
};

const SCREENS = { many: 'screen_many', one: 'screen_one' } as const;
const PAGES = { many: 'page_many', one: 'page_one' } as const;

function joined(parts: readonly string[]): string {
    return parts.join(` ${word('day_and')} `);
}

export function groupName(purpose: DesignPurpose): string {
    return word(GROUP_WORDS[purpose]);
}

export function countOf(screens: readonly BoardScreen[]): string {
    const forTv = screens.filter(({ design }) => isForTv(design)).length;
    const pages = screens.length - forTv;

    return joined([
        ...(forTv > 0 ? [countWord(forTv, SCREENS)] : []),
        ...(pages > 0 ? [countWord(pages, PAGES)] : []),
    ]);
}

export function sizeParts({
    screens,
    sizeWord,
}: BoardDesign): readonly [string, string] {
    return [`${countOf(screens)},`, word(sizeWord)];
}

export function kindsText({
    onlyKinds,
}: Pick<DesignFacts, 'onlyKinds'>): string {
    if (onlyKinds.length === 0) {
        return word('card_whole');
    }
    const names = onlyKinds.flatMap((name) =>
        name.toLocaleLowerCase('nl').split(` ${word('day_and')} `),
    );

    return word('card_only', new Intl.ListFormat('nl').format(names));
}

export function addAllText({
    screens: { length },
}: Pick<BoardDesign, 'screens'>): string {
    if (length === 1) {
        return word('card_add');
    }

    return length === 2
        ? word('card_add_both')
        : word('card_add_all', length);
}

export function oneText(design: DesignFacts, isChosen: boolean): string {
    if (isForTv(design)) {
        return word(isChosen ? 'card_remove_screen' : 'card_add_screen');
    }

    return word(isChosen ? 'card_remove_page' : 'card_add_page');
}
