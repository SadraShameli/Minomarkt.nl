const LAST_STEP = 0.5;
const SLACK = 0.05;

export interface Runway {
    readonly count: number;
    readonly distance: number;
    readonly height: number;
}

export function keepWithin(
    value: number,
    lowest: number,
    highest: number,
): number {
    return Math.min(highest, Math.max(lowest, value));
}

function stepLength({
    count,
    height,
}: Pick<Runway, 'count' | 'height'>): number {
    return height / (count - 1 + LAST_STEP);
}

function placeOn(runway: Runway): number | null {
    const step = stepLength(runway);
    return step > 0
        ? keepWithin(runway.distance / step, 0, runway.count - 1)
        : null;
}

export function dishAt(runway: Runway, otherwise = 0): number {
    const place = placeOn(runway);
    return place === null ? otherwise : Math.round(place);
}

export function dishAfterScroll(runway: Runway, shown: number): number {
    const place = placeOn(runway);
    return place === null || Math.abs(place - shown) <= LAST_STEP + SLACK
        ? shown
        : Math.round(place);
}

export function scrollToDish(runway: Runway, dish: number): number {
    const { distance, height } = runway;
    return distance >= 0 && distance < height
        ? dish * stepLength(runway) - distance
        : 0;
}

export function scrollToStart(
    { distance, height }: Omit<Runway, 'count'>,
    newHeight: number,
): number {
    const beyond = distance - height;
    return (beyond < 0 ? 0 : newHeight + beyond) - distance;
}

const MOST_LINES = 2;
const LEAST_LETTERS = 13;

export interface NameLines {
    readonly lines: readonly string[];
    readonly longest: number;
}

function linesOf(name: string, most: number): string[] {
    const lines: string[] = [];
    let line = '';
    for (const word of name.split(' ')) {
        const joined = `${line} ${word}`.trimStart();
        if (line !== '' && Array.from(joined).length > most) {
            lines.push(line);
            line = word;
        } else {
            line = joined;
        }
    }
    return [...lines, line];
}

export function nameInLines(name: string): NameLines {
    let most = LEAST_LETTERS;
    let lines = linesOf(name, most);
    while (lines.length > MOST_LINES) {
        most += 1;
        lines = linesOf(name, most);
    }
    return {
        lines,
        longest: Math.max(
            LEAST_LETTERS,
            ...lines.map((line) => Array.from(line).length),
        ),
    };
}
