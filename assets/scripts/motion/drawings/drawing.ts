export interface Drawing {
    enter?: (
        svg: SVGSVGElement,
        delay: number,
        isLooping: boolean,
    ) => readonly Animation[];
    hover: (svg: SVGSVGElement, isLooping: boolean) => readonly Animation[];
}
