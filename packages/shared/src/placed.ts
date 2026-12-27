export interface Placed {
    readonly address: string;
    readonly localAddress?: string | undefined;
}

export function shownAddress({ address, localAddress }: Placed): string {
    return localAddress ?? address;
}

export function isPlacedAt(placed: Placed, address: string): boolean {
    return placed.address === address || placed.localAddress === address;
}
