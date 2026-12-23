import {
    ChangingPart,
    coverParts,
    emit,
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
        void settled?.end().then(() => {
            if (isFailed) {
                emit('mino:toast', {
                    type: 'error',
                    message: isTooSlow ? i18n.tooSlow : i18n.error,
                });
            }
        });
    });
}
