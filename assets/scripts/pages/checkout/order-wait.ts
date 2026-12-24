import { Outcome, pack, Package } from '~/scripts/utils';

const BUTTON = '#place_order';
const WAITING =
    '.processing, .mino-checkout__layout--pay:has(> [class~="blockOverlay"])';

export function showOrderWait(root: HTMLElement): void {
    let packed: HTMLElement | null = null;
    let finish: ((outcome: Outcome) => void) | null = null;

    const update = (): void => {
        const button = root.querySelector<HTMLElement>(BUTTON);
        const isWaiting = button?.closest(WAITING) != null;
        if (isWaiting && button !== packed) {
            packed = button;
            finish = pack(button, Package.Bag);
        } else if (!isWaiting && packed) {
            finish?.(Outcome.Left);
            packed = null;
            finish = null;
        }
    };

    new MutationObserver(update).observe(root, {
        attributeFilter: ['class'],
        childList: true,
        subtree: true,
    });
}
