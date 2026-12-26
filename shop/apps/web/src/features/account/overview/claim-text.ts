import type { ClaimedOrders } from '@minomarkt/shared/shapes/account';

type AddedOrders = Omit<
    Extract<ClaimedOrders, { linkSent: false }>,
    'linkSent'
>;

export const LINK_SENT =
    'Je ontvangt binnen een minuut een e-mail met een link. Klik daarop om verder te gaan.';

const NOTHING_LEFT = 'Je eerdere bestellingen staan al in je account.';

function pointsText(points: number): string {
    return points === 1 ? '1 Mino Punt' : `${points} Mino Punten`;
}

function pendingText(points: number, isMore: boolean): string {
    const start = isMore ? 'Nog ' : '';
    return `${start}${pointsText(points)} ${points === 1 ? 'wordt' : 'worden'} bijgeschreven na afhalen.`;
}

export function claimedText({
    orders,
    pendingPoints,
    points,
}: AddedOrders): string {
    const sentences = [
        orders > 0 &&
            (orders === 1
                ? '1 eerdere bestelling is aan je account toegevoegd.'
                : `${orders} eerdere bestellingen zijn aan je account toegevoegd.`),
        points > 0 && `Je hebt ${pointsText(points)} ontvangen.`,
        pendingPoints > 0 && pendingText(pendingPoints, points > 0),
    ].filter((sentence) => sentence !== false);
    return sentences.length === 0 ? NOTHING_LEFT : sentences.join(' ');
}
