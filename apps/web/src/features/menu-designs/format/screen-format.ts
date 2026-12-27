export const FileType = { Pdf: 'pdf', Png: 'png' } as const;

export type FileType = (typeof FileType)[keyof typeof FileType];

interface PrintPage {
    readonly heightMm: number;
    readonly widthMm: number;
}

const PRINT_PAGES = {
    a4Landscape: { heightMm: 210, widthMm: 297 },
    a4Portrait: { heightMm: 297, widthMm: 210 },
    a5Portrait: { heightMm: 210, widthMm: 148 },
} as const satisfies Record<string, PrintPage>;

const PRINT_DPI = 300;
const SCREEN_DPI = 96;
const PRINT_SCALE = PRINT_DPI / SCREEN_DPI;

export const ScreenTheme = { Light: 'light', Dark: 'dark' } as const;

export type ScreenTheme = (typeof ScreenTheme)[keyof typeof ScreenTheme];

export interface ScreenFormat {
    readonly extraPage: {
        readonly columns: number;
        readonly rowsPerColumn: number;
    };
    readonly heightPx: number;
    readonly key: string;
    readonly page: PrintPage | null;
    readonly pictureScale: number;
    readonly widthPx: number;
}

export const SCREEN_FORMATS = {
    tv: {
        extraPage: { columns: 3, rowsPerColumn: 14 },
        heightPx: 1080,
        key: 'tv',
        page: null,
        pictureScale: 2,
        widthPx: 1920,
    },
    a4Landscape: {
        extraPage: { columns: 3, rowsPerColumn: 16 },
        heightPx: 794,
        key: 'a4-landscape',
        page: PRINT_PAGES.a4Landscape,
        pictureScale: PRINT_SCALE,
        widthPx: 1123,
    },
    a4Portrait: {
        extraPage: { columns: 2, rowsPerColumn: 30 },
        heightPx: 1123,
        key: 'a4-portrait',
        page: PRINT_PAGES.a4Portrait,
        pictureScale: PRINT_SCALE,
        widthPx: 794,
    },
    a5Portrait: {
        extraPage: { columns: 1, rowsPerColumn: 28 },
        heightPx: 794,
        key: 'a5-portrait',
        page: PRINT_PAGES.a5Portrait,
        pictureScale: PRINT_SCALE,
        widthPx: 559,
    },
} as const satisfies Record<string, ScreenFormat>;
