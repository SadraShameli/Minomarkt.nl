const SHUTTER_SELECTOR = '[data-mino-shutter]';

export function initShutter(root: HTMLElement): void {
    const shutter = root.querySelector<HTMLElement>(SHUTTER_SELECTOR);
    if (!shutter) {
        return;
    }

    let hasLeft = false;
    new IntersectionObserver(([entry]) => {
        if (entry?.isIntersecting === true && hasLeft) {
            for (const animation of shutter.getAnimations({ subtree: true })) {
                animation.currentTime = 0;
                animation.play();
            }
        }
        hasLeft = entry?.isIntersecting === false;
    }).observe(shutter);
}
