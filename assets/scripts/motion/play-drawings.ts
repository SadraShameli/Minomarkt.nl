import { DrawingName, DRAWINGS } from './drawings';
import { Stage } from './stage';
import { isLoop } from './timing';

const DRAWING_SELECTOR = '[data-mino-drawing]';
export const AREA_SELECTOR = '[data-mino-drawing-area]';
const OWNER_SELECTOR = `[data-mino-enter], ${AREA_SELECTOR}`;

const NAMES = new Map<string, DrawingName>(
    Object.values(DrawingName).map((name) => [name, name]),
);

interface FoundDrawing {
    isLooping: boolean;
    name: DrawingName;
    svg: SVGSVGElement;
}

function drawingsIn(area: HTMLElement): FoundDrawing[] {
    return [area, ...area.querySelectorAll<HTMLElement>(DRAWING_SELECTOR)]
        .filter(
            (wrapper) =>
                wrapper === area ||
                wrapper.parentElement?.closest(OWNER_SELECTOR) === area,
        )
        .flatMap((wrapper) => {
            const name = NAMES.get(wrapper.dataset.minoDrawing ?? '');
            const svg = wrapper.querySelector('svg');

            return name !== undefined && svg
                ? [
                      {
                          isLooping: 'minoDrawingLoop' in wrapper.dataset,
                          name,
                          svg,
                      },
                  ]
                : [];
        });
}

function showOutside(svg: SVGSVGElement, stage: Stage): void {
    const { overflow } = svg.style;
    svg.style.overflow = 'visible';
    stage.onClear(() => {
        svg.style.overflow = overflow;
    });
}

export function enterDrawings(
    area: HTMLElement,
    delay: number,
    stage: Stage,
): void {
    for (const { isLooping, name, svg } of drawingsIn(area)) {
        showOutside(svg, stage);
        stage.add(...(DRAWINGS[name].enter?.(svg, delay, isLooping) ?? []));
    }
}

export function playDrawings(area: HTMLElement): void {
    const stage = new Stage();
    enterDrawings(area, 0, stage);
    void stage.settled();
}

export function hoverDrawings(area: HTMLElement, stage: Stage): void {
    for (const { name, svg } of drawingsIn(area)) {
        const isLooping = svg.getAnimations({ subtree: true }).some(isLoop);
        showOutside(svg, stage);
        stage.add(...DRAWINGS[name].hover(svg, isLooping));
    }
}

export function unfinishedMotions(area: HTMLElement): Animation[] {
    return drawingsIn(area)
        .flatMap(({ svg }) => svg.getAnimations({ subtree: true }))
        .filter(
            (animation) =>
                animation.timeline === document.timeline &&
                animation.playState !== 'finished' &&
                !isLoop(animation),
        );
}
