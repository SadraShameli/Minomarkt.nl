import { ToastSource } from '~/scripts/types';
import {
    ChangingPart,
    coverParts,
    emit,
    forgetFailures,
    on,
    type Skeleton,
} from '~/scripts/utils';

const PARTS = [
    ChangingPart.PackageDiscount,
    ChangingPart.Tax,
    ChangingPart.Total,
    ChangingPart.Points,
];
const CHOSEN_METHOD = 'input[name="payment_method"]:checked';

export function coverCheckoutUpdates(form: HTMLFormElement): void {
    const method = (): string =>
        form.querySelector<HTMLInputElement>(CHOSEN_METHOD)?.value ?? '';
    let priced = method();
    let skeleton: Skeleton | null = null;
    on('mino:checkout:updating', () => {
        if (method() === priced) {
            skeleton ??= coverParts(PARTS);
        }
        priced = method();
    });
    on('mino:checkout:settled', ({ isFailed, isTooSlow }) => {
        const { i18n } = window.MinoData;
        const settled = skeleton;
        skeleton = null;
        if (!isFailed) {
            forgetFailures(ToastSource.CheckoutUpdate);
        }
        void (settled?.end() ?? Promise.resolve()).then(() => {
            if (isFailed) {
                emit('mino:toast', {
                    message: isTooSlow ? i18n.tooSlow : i18n.error,
                    source: ToastSource.CheckoutUpdate,
                    type: 'error',
                });
            }
        });
    });
}
