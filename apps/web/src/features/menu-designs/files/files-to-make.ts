import type { DownloadRequest } from '~/features/menu-designs/board/board-state';
import {
    type BoardScreen,
    isForTv,
} from '~/features/menu-designs/board/screens';
import { FileType } from '~/features/menu-designs/format/file-type';
import type { ScreenTheme } from '~/features/menu-designs/format/screen-format';

import { menuFileName } from './file-names';

export interface FileToMake {
    readonly address: string;
    readonly name: string;
    readonly screens: readonly BoardScreen[];
}

const FILES_PLACE = '/menu-bestanden/';

function addressOf(
    name: string,
    screens: readonly BoardScreen[],
    theme: ScreenTheme,
): string {
    const asked = new URLSearchParams({
        screens: screens.map(({ key }) => key).join(','),
        theme,
    });

    return `${FILES_PLACE}${encodeURIComponent(name)}?${asked}`;
}

function pictureOf(screen: BoardScreen, theme: ScreenTheme): FileToMake {
    const name = menuFileName({
        address: screen.design.address,
        screen: screen.key,
        theme,
        type: FileType.Png,
    });

    return {
        address: addressOf(name, [screen], theme),
        name,
        screens: [screen],
    };
}

function documentOf(
    address: string,
    screens: readonly BoardScreen[],
    { isOneScreen, theme }: Pick<DownloadRequest, 'isOneScreen' | 'theme'>,
): FileToMake {
    const nameWith = (screen: string | null): string =>
        menuFileName({ address, screen, theme, type: FileType.Pdf });
    const [first] = isOneScreen ? screens : [];

    return {
        address: addressOf(nameWith(null), screens, theme),
        name: nameWith(first?.key ?? null),
        screens,
    };
}

export function filesToMake({
    isOneScreen,
    printKinds,
    screens,
    theme,
}: DownloadRequest): FileToMake[] {
    const pictures = screens.filter(
        ({ design }) => isForTv(design) || printKinds.includes(FileType.Png),
    );
    const pages = printKinds.includes(FileType.Pdf)
        ? screens.filter(({ design }) => !isForTv(design))
        : [];
    const documents = Map.groupBy(pages, ({ design }) => design.address);

    return [
        ...pictures.map((screen) => pictureOf(screen, theme)),
        ...Array.from(documents, ([address, own]) =>
            documentOf(address, own, { isOneScreen, theme }),
        ),
    ];
}
