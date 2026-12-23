export { ReadingContents } from './reading-contents';

const READING_LINE = 0.6;
const LAST_SCREEN = 0.3;

export function readShare(text: HTMLElement): number {
    const { height, top } = text.getBoundingClientRect();
    const screen = window.innerHeight;

    return Math.min(
        1,
        Math.max(
            0,
            (screen * READING_LINE - top) / (height - screen * LAST_SCREEN),
        ),
    );
}

export function initReadingBar(
    bar: HTMLElement,
    text: HTMLElement,
    { clearsAfterText = false } = {},
): void {
    const update = (): void => {
        const isPast =
            clearsAfterText && text.getBoundingClientRect().bottom < 0;
        bar.style.transform = `scaleX(${String(isPast ? 0 : readShare(text))})`;
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
}
