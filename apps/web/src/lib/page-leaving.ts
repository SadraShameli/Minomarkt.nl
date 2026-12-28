export const LONGEST_LEAVING_MS = 10_000;

let isLeaving = false;
let timer: number | undefined;

function stay(): void {
    window.clearTimeout(timer);
    isLeaving = false;
}

export function noteLeaving(): void {
    window.clearTimeout(timer);
    isLeaving = true;
    timer = window.setTimeout(stay, LONGEST_LEAVING_MS);
}

export function isPageLeaving(): boolean {
    return isLeaving;
}

export function watchLeaving(): void {
    window.addEventListener('beforeunload', noteLeaving);
    window.addEventListener('pageshow', stay);
}
