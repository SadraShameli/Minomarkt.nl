import { stopWooCommerceScroll } from '~/scripts/components/checkout-events-bridge';
import { ToastType } from '~/scripts/types';
import { emit } from '~/scripts/utils';

const NOTICE = '#mollie-notice';
const FIRST_MISTAKE = '.mollie-component.is-invalid';
const ERROR_NAME = /^Error: /;

export function showCardErrorAsToast(): void {
    document.addEventListener('checkout_error', () => {
        const notice = document.querySelector<HTMLElement>(NOTICE);
        if (!notice) {
            return;
        }

        const message = notice.textContent.trim().replace(ERROR_NAME, '');
        notice.remove();
        stopWooCommerceScroll();
        document
            .querySelector<HTMLElement>(FIRST_MISTAKE)
            ?.scrollIntoView({ block: 'center' });
        emit('mino:toast', { message, type: ToastType.Error });
    });
}
