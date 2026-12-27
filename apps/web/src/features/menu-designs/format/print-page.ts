export interface PrintPage {
    readonly heightMm: number;
    readonly widthMm: number;
}

export const PRINT_PAGES = {
    a4Landscape: { heightMm: 210, widthMm: 297 },
    a4Portrait: { heightMm: 297, widthMm: 210 },
    a5Portrait: { heightMm: 210, widthMm: 148 },
} as const satisfies Record<string, PrintPage>;
