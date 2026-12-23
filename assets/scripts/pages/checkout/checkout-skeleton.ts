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
    on('mino:checkout:settled', ({ isFailed }) => {
        const settled = skeleton;
        skeleton = null;
        void settled?.end().then(() => {
            if (isFailed) {
                emit('mino:toast', {
                    type: 'error',
                    message: window.MinoData.i18n.error,
                });
            }
        });
    });
}
