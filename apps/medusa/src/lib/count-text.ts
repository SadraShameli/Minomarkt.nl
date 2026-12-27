function countText(count: number, one: string, many: string): string {
    return `${count} ${Math.abs(count) === 1 ? one : many}`;
}

export function ordersText(count: number): string {
    return countText(count, 'bestelling', 'bestellingen');
}

export function pointsText(count: number): string {
    return countText(count, 'punt', 'punten');
}
