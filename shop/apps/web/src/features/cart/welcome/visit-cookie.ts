export const VISIT_COOKIE = '__Host-mino_welcome';

const SECONDS_IN_DAY = 86_400;

export function newVisit(daysKept: number): {
    readonly secondsKept: number;
    readonly value: string;
} {
    return {
        secondsKept: daysKept * SECONDS_IN_DAY,
        value: crypto.randomUUID(),
    };
}
