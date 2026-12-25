import { stopFoldingWithoutMotion } from '~/scripts/components/checkout-events-bridge';
import { holdPlace } from '~/scripts/utils';

const CARD = '.mino-checkout-card';
const METHOD = 'input[name="payment_method"]';
const FOLDING_MS = 600;

export function holdChosenPayment(root: HTMLElement): void {
    stopFoldingWithoutMotion();
    root.addEventListener(
        'click',
        ({ target }) => {
            const card =
                target instanceof HTMLInputElement && target.matches(METHOD)
                    ? target.closest(CARD)
                    : null;
            if (!(target instanceof HTMLInputElement) || !card) {
                return;
            }

            const chosen = `label[for="${CSS.escape(target.id)}"]`;
            holdPlace({
                box: card,
                duration: FOLDING_MS,
                find: () => root.querySelector(chosen),
            });
        },
        true,
    );
}
