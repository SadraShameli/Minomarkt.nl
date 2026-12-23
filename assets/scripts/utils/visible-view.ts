const ZOOMED = 1.01;
const ZOOMED_CLASS = 'mino-zoomed-in';

let keyboard = 0;

export function isZoomedIn(): boolean {
    return (window.visualViewport?.scale ?? 1) > ZOOMED;
}

export function keyboardHeight(): number {
    const view = window.visualViewport;
    if (view && !isZoomedIn()) {
        keyboard = Math.max(
            0,
            window.innerHeight - view.height - view.offsetTop,
        );
    }

    return keyboard;
}

window.visualViewport?.addEventListener('resize', () => {
    document.documentElement.classList.toggle(ZOOMED_CLASS, isZoomedIn());
});
