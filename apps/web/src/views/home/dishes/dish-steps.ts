export function keepWithin(
    value: number,
    lowest: number,
    highest: number,
): number {
    return Math.min(highest, Math.max(lowest, value));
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
