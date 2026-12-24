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

export function coverCheckoutUpdates(): void {
    let skeleton: Skeleton | null = null;
    on('mino:checkout:updating', () => {
        skeleton ??= coverParts(PARTS);
    });
    on('mino:checkout:settled', ({ isFailed, isTooSlow }) => {
        const { i18n } = window.MinoData;
        const settled = skeleton;
        skeleton = null;
        if (!isFailed) {
            forgetFailures(ToastSource.CheckoutUpdate);
        }
        void settled?.end().then(() => {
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
