export interface Region {
    from: number;
    to: number;
}

const FOOTER_EDGE = 50;
const SHORTEST_STAY = 0.6;

export type EdgeAbove = (footer: HTMLElement) => number;

export const footerTop: EdgeAbove = (footer) =>
    footer.getBoundingClientRect().top;

export function footerRegion(top: number): Region {
    return { from: top - (window.innerHeight - FOOTER_EDGE), to: Infinity };
}

const WHOLE_BELOW = 80;

function shownFrom(height: number): number {
    return height < WHOLE_BELOW ? height : 0;
}

export function blockRegion(block: Element, leavesAt: number): Region | null {
    const { bottom, height, top } = block.getBoundingClientRect();

    return height > 0
        ? {
              from: top + shownFrom(height) - window.innerHeight,
              to: bottom - window.innerHeight * leavesAt,
          }
        : null;
}

export function fromBlockOn(block: Element): Region | null {
    const region = blockRegion(block, 0);

    return region && { ...region, to: Infinity };
}

export function joined(regions: readonly Region[]): Region[] {
    const whole: Region[] = [];
    for (const { from, to } of [...regions].sort(
        (one, other) => one.from - other.from,
    )) {
        const last = whole.at(-1);
        if (last && from <= last.to) {
            last.to = Math.max(last.to, to);
        } else {
            whole.push({ from, to });
        }
    }

    return whole;
}

export function roomAbove(regions: readonly Region[]): number {
    const lastAbove = Math.max(
        -Infinity,
        ...regions.filter(({ from }) => from < 0).map(({ to }) => to),
    );
    const firstBelow = Math.min(
        Infinity,
        ...regions.filter(({ from }) => from >= 0).map(({ from }) => from),
    );

    return firstBelow - lastAbove < window.innerHeight * SHORTEST_STAY
        ? 0
        : Math.max(0, -lastAbove);
}

export function isInside(regions: readonly Region[]): boolean {
    return roomAbove(regions) === 0;
}
