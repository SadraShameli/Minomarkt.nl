import { conjunctionText } from '@minomarkt/shared/format';

import { DesignPurpose } from '~/features/menu-designs/designs/design';
import { FileType } from '~/features/menu-designs/format/screen-format';
import { countWord, type Word, word } from '~/features/menu-designs/words';

import { type DownloadFault, FaultReason } from './board-state';
import {
    type Board,
    type BoardDesign,
    type BoardScreen,
    type ChosenDesign,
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

    return word('card_only', conjunctionText(names));
}

export function addAllText({
    screens: { length },
}: Pick<BoardDesign, 'screens'>): string {
    if (length === 1) {
        return word('card_add');
    }

    return length === 2 ? word('card_add_both') : word('card_add_all', length);
}

export function oneText(design: DesignFacts, isChosen: boolean): string {
    if (isForTv(design)) {
        return word(isChosen ? 'card_remove_screen' : 'card_add_screen');
    }

    return word(isChosen ? 'card_remove_page' : 'card_add_page');
}

export function hintText([first]: readonly BoardDesign[]): string {
    return word(
        'receipt_hint',
        first === undefined ? word('card_add') : addAllText(first),
    );
}

export function shareText({ design, screens }: ChosenDesign): string {
    const total = design.screens.length;
    if (screens.length < total) {
        return word('receipt_part', screens.length, countOf(design.screens));
    }

    return total === 1
        ? countOf(screens)
        : word('receipt_whole', countOf(screens));
}

export function filesText(
    { design, screens }: ChosenDesign,
    printKinds: readonly FileType[],
): string {
    const kinds = isForTv(design) ? [FileType.Png] : printKinds;

    return joined(
        kinds.map((kind) => {
            const count = kind === FileType.Pdf ? 1 : screens.length;

            return `${count} ${fileKindName(kind)}`;
        }),
    );
}

export function fileKindName(kind: FileType): string {
    return kind.toUpperCase();
}

export function downloadTexts({
    chosen,
    screens,
}: Pick<Board, 'chosen' | 'screens'>): {
    readonly long: string;
    readonly short: string;
} {
    if (chosen.length === 0) {
        return {
            long: word('download_all', screens.length),
            short: word('download_all_short', screens.length),
        };
    }
    const isMixed =
        new Set(chosen.map(({ design }) => isForTv(design))).size > 1;

    return {
        long: word('download_some', isMixed ? chosen.length : countOf(chosen)),
        short: word('download_some', chosen.length),
    };
}

function reasonText({
    photo,
    reason,
}: Pick<DownloadFault, 'photo' | 'reason'>): string {
    switch (reason) {
        case FaultReason.Offline: {
            return word('failed_offline');
        }
        case FaultReason.Other: {
            return word('failed_other');
        }
        case FaultReason.Photo: {
            return photo
                ? word('failed_photo_of', photo)
                : word('failed_photo');
        }
        case FaultReason.SignedOut: {
            return word('failed_signed_out');
        }
    }
}

function namesOf(screens: readonly BoardScreen[]): string {
    const names = screens.map(({ design, place }) =>
        screens.length === 1 ? `${design.name} ${place}` : design.name,
    );

    return [...new Set(names)].join(', ');
}

export function faultText({ photo, reason, screens }: DownloadFault): string {
    return `${namesOf(screens)}: ${reasonText({ photo, reason })}`;
}
