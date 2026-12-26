export interface OrderAddresses {
    readonly address: string;
    readonly payAddress: string;
    readonly againAddress: string;
}

export function orderAddresses(
    number: string,
    accessKey: string,
): OrderAddresses {
    const key = new URLSearchParams({ key: accessKey });
    const again = new URLSearchParams({ order: number, key: accessKey });
    return {
        address: `/afrekenen/order-received/${number}/?${key}`,
        payAddress: `/afrekenen/order-pay/${number}/?${key}`,
        againAddress: `/account/opnieuw/?${again}`,
    };
}
