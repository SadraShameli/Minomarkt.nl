export const PageOrientation = {
    Landscape: 'landscape',
    Portrait: 'portrait',
} as const;

export type PageOrientation =
    (typeof PageOrientation)[keyof typeof PageOrientation];

export class PrintPage {
    static readonly A4Landscape = new PrintPage(297, 210);

    static readonly A4Portrait = new PrintPage(210, 297);

    static readonly A5Portrait = new PrintPage(148, 210);

    private constructor(
        readonly width: number,
        readonly height: number,
    ) {}

    get orientation(): PageOrientation {
        return this.width > this.height
            ? PageOrientation.Landscape
            : PageOrientation.Portrait;
    }

    get size(): number[] {
        return [this.width, this.height];
    }
}
