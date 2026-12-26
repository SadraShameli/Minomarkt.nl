export interface Movement {
    readonly enter?: (
        drawing: SVGSVGElement,
        delay: number,
        isRepeating: boolean,
    ) => readonly Animation[];
    readonly hover?: (drawing: SVGSVGElement) => readonly Animation[];
    readonly parts: readonly string[];
}
