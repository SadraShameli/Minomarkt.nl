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

function fileOf(
    address: string,
    screens: readonly BoardScreen[],
    theme: ScreenTheme,
    type: FileType,
): FileToMake {
    const keys = screens.map(({ key }) => key);
    const name = menuFileName({ address, screens: keys, theme, type });
    const question = new URLSearchParams({
        design: address,
        screens: keys.join(','),
        theme,
        type,
    });

    return {
        address: `${FILES_PLACE}${encodeURIComponent(name)}?${question}`,
        name,
        screens,
    };
}

export function filesToMake({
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
        ...pictures.map((screen) =>
            fileOf(screen.design.address, [screen], theme, FileType.Png),
        ),
        ...Array.from(documents, ([address, own]) =>
            fileOf(address, own, theme, FileType.Pdf),
        ),
    ];
}
