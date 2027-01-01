export const LONGEST_LEAVING_MS = 10_000;

let isLeaving = false;
let timer: number | undefined;
const waiting = new Set<() => void>();

function stay(): void {
    window.clearTimeout(timer);
    isLeaving = false;
    for (const goOn of waiting) {
        goOn();
    }
    waiting.clear();
}

export function noteLeaving(): void {
    window.clearTimeout(timer);
    isLeaving = true;
    timer = window.setTimeout(stay, LONGEST_LEAVING_MS);
}

export async function untilPageStays(): Promise<void> {
    if (isLeaving) {
        await new Promise<void>((resolve) => {
            waiting.add(resolve);
        });
    }
}

export function isPageLeaving(): boolean {
    return isLeaving;
}

export function watchLeaving(): void {
    window.addEventListener('beforeunload', noteLeaving);
    window.addEventListener('pageshow', stay);
}
