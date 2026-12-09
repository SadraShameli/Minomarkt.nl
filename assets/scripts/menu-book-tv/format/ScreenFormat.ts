import { FileType } from './FileType';
import { OverflowCapacity } from './OverflowCapacity';
import { PrintPage } from './PrintPage';

const PRINT_DPI = 300;
const CSS_DPI = 96;

export class ScreenFormat {
    static readonly Tv = new ScreenFormat(
        'tv',
        1920,
        1080,
        2,
        null,
        new OverflowCapacity(3, 14),
    );

    static readonly A4Landscape = new ScreenFormat(
        'a4-landscape',
        1123,
        794,
        PRINT_DPI / CSS_DPI,
        PrintPage.A4Landscape,
        new OverflowCapacity(3, 16),
    );

    static readonly A4Portrait = new ScreenFormat(
        'a4-portrait',
        794,
        1123,
        PRINT_DPI / CSS_DPI,
        PrintPage.A4Portrait,
        new OverflowCapacity(2, 30),
    );

    static readonly A5Portrait = new ScreenFormat(
        'a5-portrait',
        559,
        794,
        PRINT_DPI / CSS_DPI,
        PrintPage.A5Portrait,
        new OverflowCapacity(1, 28),
    );

    private constructor(
        readonly key: string,
        readonly width: number,
        readonly height: number,
        readonly exportScale: number,
        readonly page: PrintPage | null,
        readonly overflow: OverflowCapacity,
    ) {}

    get fileType(): FileType {
        return this.page === null ? FileType.Png : FileType.Pdf;
    }

    get fileTypes(): readonly FileType[] {
        return this.page === null
            ? [FileType.Png]
            : [FileType.Pdf, FileType.Png];
    }

    static fromKey(key: string | undefined): ScreenFormat | null {
        return (
            [
                ScreenFormat.Tv,
                ScreenFormat.A4Landscape,
                ScreenFormat.A4Portrait,
                ScreenFormat.A5Portrait,
            ].find((format) => format.key === key) ?? null
        );
    }
}
