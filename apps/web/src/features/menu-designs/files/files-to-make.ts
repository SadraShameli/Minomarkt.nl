import { groupedBy } from '@minomarkt/shared/grouped';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

import type { DownloadRequest } from '~/features/menu-designs/board/board-state';
import {
    type BoardScreen,
    isForTv,
} from '~/features/menu-designs/board/screens';
import { FileType } from '~/features/menu-designs/format/screen-format';
import { routes } from '~/lib/routes';

import { type MenuFile, menuFileName } from './file-names';

export interface FileToMake {
    readonly address: string;
    readonly name: string;
    readonly screens: readonly BoardScreen[];
}

function fileOf(
    screens: readonly BoardScreen[],
    asked: Omit<MenuFile, 'screens'>,
): FileToMake {
    const { address, locale, theme, type } = asked;
    const keys = screens.map(({ key }) => key);
    const name = menuFileName({ ...asked, screens: keys });
    const question = new URLSearchParams({
        design: address,
        ...(locale === DEFAULT_LOCALE ? {} : { language: locale }),
        screens: keys.join(','),
        theme,
        type,
    });

    return {
        address: `${routes.menuFile(name)}?${question}`,
        name,
        screens,
    };
}

export function filesToMake(
    { printKinds, screens, theme }: DownloadRequest,
    locale: Locale,
): FileToMake[] {
    const pictures = screens.filter(
        ({ design }) => isForTv(design) || printKinds.includes(FileType.Png),
    );
    const pages = printKinds.includes(FileType.Pdf)
        ? screens.filter(({ design }) => !isForTv(design))
        : [];
    const documents = groupedBy(pages, ({ design }) => design.address);

    return [
        ...pictures.map((screen) =>
            fileOf([screen], {
                address: screen.design.address,
                locale,
                theme,
                type: FileType.Png,
            }),
        ),
        ...Array.from(documents, ([address, own]) =>
            fileOf(own, { address, locale, theme, type: FileType.Pdf }),
        ),
    ];
}
