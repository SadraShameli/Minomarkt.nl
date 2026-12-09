export enum OverflowKind {
    Print = 'meer',
    Extra = 'extra',
}

export class OverflowKey {
    static of(kind: OverflowKind, index: number): string {
        return `${kind}-${index + 1}`;
    }
}
