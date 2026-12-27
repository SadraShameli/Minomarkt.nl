import { conjunctionText } from '@minomarkt/shared/format';
import { isolated } from '@minomarkt/shared/isolated';
import type { Locale } from '@minomarkt/shared/values/locale';
import { useLocale, useTranslations } from 'next-intl';

import { FileType } from '~/features/menu-designs/format/screen-format';
import type { Translator } from '~/lib/i18n/translator';
import { inSentence } from '~/lib/in-sentence';
import { nameList } from '~/lib/name-list';

import { type DownloadFault, FaultReason } from './board-state';
import {
    type Board,
    type BoardDesign,
    type BoardScreen,
    type ChosenDesign,
    type DesignFacts,
    isForTv,
} from './screens';

const DUTCH_AND = ' en ';

export interface BoardWords {
    readonly locale: Locale;
    readonly t: Translator<'menuBoard'>;
}

export function useBoardWords(): BoardWords {
    return { locale: useLocale(), t: useTranslations('menuBoard') };
}

export function countOf(
    screens: readonly BoardScreen[],
    { t }: BoardWords,
): string {
    const forTv = screens.filter(({ design }) => isForTv(design)).length;
    const pages = screens.length - forTv;
    if (forTv === 0) {
        return t('count.pages', { count: pages });
    }
    const tvText = t('count.screens', { count: forTv });

    return pages === 0
        ? tvText
        : t('count.both', {
              pages: t('count.pages', { count: pages }),
              screens: tvText,
          });
}

export function kindsText(
    { onlyKinds }: Pick<DesignFacts, 'onlyKinds'>,
    { locale, t }: BoardWords,
): string {
    if (onlyKinds.length === 0) {
        return t('contents.whole');
    }
    const names = onlyKinds.flatMap((name) =>
        inSentence(name, locale).split(DUTCH_AND),
    );

    return t('contents.only', { names: conjunctionText(names, locale) });
}

export function addAllText(
    { screens }: Pick<BoardDesign, 'screens'>,
    { t }: BoardWords,
): string {
    return t('add.all', { count: screens.length });
}

export function oneText(
    design: DesignFacts,
    isChosen: boolean,
    { t }: BoardWords,
): string {
    const kind = isForTv(design) ? 'screen' : 'page';

    return isChosen ? t(`remove.${kind}`) : t(`add.${kind}`);
}

export function hintText(
    [first]: readonly BoardDesign[],
    { t }: BoardWords,
): string {
    return t('receipt.hint', {
        button: t('add.all', { count: first?.screens.length ?? 1 }),
    });
}

export function shareText(
    { design, screens }: ChosenDesign,
    { t }: BoardWords,
): string {
    const count = design.screens.length;
    const chosen = screens.length;
    if (isForTv(design)) {
        return chosen < count
            ? t('share.screens', { chosen, count })
            : t('share.wholeScreens', { count });
    }

    return chosen < count
        ? t('share.pages', { chosen, count })
        : t('share.wholePages', { count });
}

export function filesText(
    { design, screens }: ChosenDesign,
    printKinds: readonly FileType[],
    { t }: BoardWords,
): string {
    const kinds = isForTv(design) ? [FileType.Png] : printKinds;
    const [first = '', last] = kinds.map((kind) =>
        t('files.ofKind', {
            count: kind === FileType.Pdf ? 1 : screens.length,
            kind: fileKindName(kind),
        }),
    );

    return last === undefined ? first : t('files.both', { first, last });
}

export function fileKindName(kind: FileType): string {
    return kind.toUpperCase();
}

export function downloadTexts(
    { chosen, screens }: Pick<Board, 'chosen' | 'screens'>,
    { t }: BoardWords,
): {
    readonly long: string;
    readonly short: string;
} {
    if (chosen.length === 0) {
        const count = screens.length;
        return {
            long: t('download.all', { count }),
            short: t('download.allShort', { count }),
        };
    }
    const count = chosen.length;
    const short = t('download.some', { count });
    const forTv = chosen.filter(({ design }) => isForTv(design)).length;
    if (forTv === count) {
        return { long: t('download.screens', { count }), short };
    }

    return {
        long: forTv === 0 ? t('download.pages', { count }) : short,
        short,
    };
}

function reasonText(
    { photo, reason }: Pick<DownloadFault, 'photo' | 'reason'>,
    { locale, t }: BoardWords,
): string {
    switch (reason) {
        case FaultReason.Offline: {
            return t('faults.offline');
        }
        case FaultReason.Other: {
            return t('faults.other');
        }
        case FaultReason.Photo: {
            return photo
                ? t('faults.photoOf', { photo: isolated(photo, locale) })
                : t('faults.photo');
        }
        case FaultReason.SignedOut: {
            return t('faults.signedOut');
        }
    }
}

function namesOf(
    screens: readonly BoardScreen[],
    { locale }: BoardWords,
): string {
    const names = screens.map(({ design, place }) =>
        screens.length === 1 ? `${design.name} ${place}` : design.name,
    );

    return nameList(
        [...new Set(names)].map((name) => isolated(name, locale)),
        locale,
    );
}

export function faultText(
    { photo, reason, screens }: DownloadFault,
    words: BoardWords,
): string {
    return words.t('faults.line', {
        reason: reasonText({ photo, reason }, words),
        screens: namesOf(screens, words),
    });
}
