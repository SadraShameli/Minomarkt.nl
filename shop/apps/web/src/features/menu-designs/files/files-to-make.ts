import type { DownloadRequest } from '../board/board-state';
import { type BoardScreen, isForTv } from '../board/screens';
import { FileType } from '../format/file-type';
import { ScreenTheme } from '../format/screen-format';

export interface FileToMake {
    readonly address: string;
    readonly name: string;
    readonly screens: readonly BoardScreen[];
}

const FILES_PLACE = '/menu-bestanden/';
const DARK_ENDING = '-donker';

function nameOf(
    parts: readonly string[],
    kind: FileType,
    theme: ScreenTheme,
): string {
    const ending = theme === ScreenTheme.Dark ? DARK_ENDING : '';

    return `${['menu', ...parts].join('-')}${ending}.${kind}`;
}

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
    const name = nameOf(
        [screen.design.address, screen.key],
        FileType.Png,
        theme,
    );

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
    const name = nameOf([address], FileType.Pdf, theme);
    const ownKeys = isOneScreen ? screens.map(({ key }) => key) : [];

    return {
        address: addressOf(name, screens, theme),
        name: nameOf([address, ...ownKeys], FileType.Pdf, theme),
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
