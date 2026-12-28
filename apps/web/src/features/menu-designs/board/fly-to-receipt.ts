import { hasReducedMotion } from '~/components/motion/reduced';

export const RECEIPT_TARGET = 'data-receipt-target';
export const CURRENT_SCREEN = 'data-current-screen';

const RECEIPT = `[${RECEIPT_TARGET}]`;
const SCREEN = `[${CURRENT_SCREEN}]`;
const LANDING_WIDTH = 110;
const LARGEST_LANDING = 0.35;
const FLIGHT_MS = 480;
const FLYER =
    'pointer-events-none fixed z-60 overflow-hidden rounded-sm [&>*]:size-full';

function receiptInView(): HTMLElement | undefined {
    return [...document.querySelectorAll<HTMLElement>(RECEIPT)].find(
        ({ offsetWidth }) => offsetWidth > 0,
    );
}

export function flyToReceipt(card: Element | null): void {
    const preview = card?.querySelector(SCREEN);
    const target = receiptInView();
    if (!preview || !target || hasReducedMotion()) {
        return;
    }
    const from = preview.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const flyer = document.createElement('div');
    flyer.className = FLYER;
    flyer.inert = true;
    flyer.append(preview.cloneNode(true));
    Object.assign(flyer.style, {
        height: `${from.height}px`,
        left: `${from.left}px`,
        top: `${from.top}px`,
        width: `${from.width}px`,
    });
    document.body.append(flyer);

    const x = to.left + to.width / 2 - from.left - from.width / 2;
    const y = to.top - from.top - from.height / 2;
    const scale = Math.min(LARGEST_LANDING, LANDING_WIDTH / from.width);
    const remove = (): void => flyer.remove();
    flyer
        .animate(
            [
                { opacity: 1, transform: 'none' },
                {
                    opacity: 0.25,
                    transform: `translate(${x}px, ${y}px) scale(${scale})`,
                },
            ],
            { duration: FLIGHT_MS, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' },
        )
        .finished.then(remove, remove);
}
