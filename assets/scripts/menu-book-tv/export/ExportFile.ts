import type { BoardScreen } from '~/scripts/menu-book-tv/board';

import { FileType } from '~/scripts/menu-book-tv/format';

const DARK_SUFFIX = '-donker';

function stemOf(stem: string, isDark: boolean): string {
    return isDark ? `${stem}${DARK_SUFFIX}` : stem;
}

export class ExportFile {
    private constructor(
        readonly name: string,
        readonly type: FileType,
        readonly screens: readonly BoardScreen[],
    ) {}

    static of(
        screens: readonly BoardScreen[],
        printTypes: readonly FileType[],
        isDark: boolean,
    ): ExportFile[] {
        const documents = new Map<string, BoardScreen[]>();
        const files: ExportFile[] = [];
        for (const screen of screens) {
            const isPrinted = screen.format.page !== null;
            if (!isPrinted || printTypes.includes(FileType.Png)) {
                files.push(ExportFile.single(screen, FileType.Png, isDark));
            }
            if (isPrinted && printTypes.includes(FileType.Pdf)) {
                const { documentStem } = screen.design;
                documents.set(documentStem, [
                    ...(documents.get(documentStem) ?? []),
                    screen,
                ]);
            }
        }

        return [
            ...files,
            ...Array.from(
                documents,
                ([stem, pages]) =>
                    new ExportFile(
                        FileType.Pdf.filename(stemOf(stem, isDark)),
                        FileType.Pdf,
                        pages,
                    ),
            ),
        ];
    }

    static single(
        screen: BoardScreen,
        type: FileType,
        isDark: boolean,
    ): ExportFile {
        return new ExportFile(
            type.filename(stemOf(screen.stem, isDark)),
            type,
            [screen],
        );
    }
}
