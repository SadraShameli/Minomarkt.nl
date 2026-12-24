const AMOUNT = /(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})/;

export function centsIn(text: string): number {
    const found = AMOUNT.exec(text);
    if (!found) {
        throw new Error(`There is no amount in "${text.trim()}".`);
    }

    return (
        Number((found[1] ?? '').replaceAll('.', '')) * 100 + Number(found[2])
    );
}
