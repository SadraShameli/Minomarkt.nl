import { MenuLabel } from '~/scripts/menu-book-tv/menu';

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
        MenuLabel.SizeTv,
    );

    static readonly A4Landscape = new ScreenFormat(
        'a4-landscape',
        1123,
        794,
        PRINT_DPI / CSS_DPI,
        PrintPage.A4Landscape,
        new OverflowCapacity(3, 16),
        MenuLabel.SizeA4Landscape,
    );

    static readonly A4Portrait = new ScreenFormat(
        'a4-portrait',
        794,
        1123,
        PRINT_DPI / CSS_DPI,
        PrintPage.A4Portrait,
        new OverflowCapacity(2, 30),
        MenuLabel.SizeA4Portrait,
    );

    static readonly A5Portrait = new ScreenFormat(
        'a5-portrait',
        559,
        794,
        PRINT_DPI / CSS_DPI,
        PrintPage.A5Portrait,
        new OverflowCapacity(1, 28),
        MenuLabel.SizeA5Portrait,
    );

    private constructor(
        readonly key: string,
        readonly width: number,
        readonly height: number,
        readonly exportScale: number,
        readonly page: PrintPage | null,
        readonly overflow: OverflowCapacity,
        readonly sizeLabel: MenuLabel,
    ) {}

    get pixelWidth(): number {
        return Math.floor(this.width * this.exportScale);
    }

    get pixelHeight(): number {
        return Math.floor(this.height * this.exportScale);
    }

    get isWide(): boolean {
        return this.width > this.height;
    }
}
