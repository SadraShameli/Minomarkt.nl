import type { ClaimedOrders } from '@minomarkt/shared/shapes/account';

import type { AccountTexts } from '~/features/account/account-texts';

type AddedOrders = Omit<
    Extract<ClaimedOrders, { linkSent: false }>,
    'linkSent'
>;

export function claimedText(
    t: AccountTexts,
    { orders, pendingPoints, points }: AddedOrders,
): string {
    const sentences = [
        orders > 0 && t('claim.added', { count: orders }),
        points > 0 && t('claim.received', { count: points }),
        pendingPoints > 0 &&
            t(points > 0 ? 'claim.morePending' : 'claim.pending', {
                count: pendingPoints,
            }),
    ].filter((sentence) => sentence !== false);
    return sentences.length === 0
        ? t('claim.nothingLeft')
        : sentences.join(' ');
}
