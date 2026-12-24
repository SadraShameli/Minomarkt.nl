const ZOOMED = 1.01;
const ZOOMED_CLASS = 'mino-zoomed-in';
const TYPING_CLASS = 'mino-typing';
const KEYBOARD_PROPERTY = '--keyboard';
const LOWEST_KEYBOARD = 120;

let keyboard = 0;
let shownKeyboard = 0;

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

function followKeyboard(): void {
    const height = Math.round(keyboardHeight());
    if (height !== shownKeyboard) {
        shownKeyboard = height;
        document.documentElement.classList.toggle(
            TYPING_CLASS,
            height > LOWEST_KEYBOARD,
        );
        document.documentElement.style.setProperty(
            KEYBOARD_PROPERTY,
            `${String(height)}px`,
        );
    }
}

window.visualViewport?.addEventListener('resize', () => {
    document.documentElement.classList.toggle(ZOOMED_CLASS, isZoomedIn());
    followKeyboard();
});
window.visualViewport?.addEventListener('scroll', followKeyboard);
