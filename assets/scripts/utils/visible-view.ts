const ZOOMED = 1.01;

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
