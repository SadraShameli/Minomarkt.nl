import { LinkParameter } from '@minomarkt/shared/link-parameters';

export interface OrderAddresses {
    readonly address: string;
    readonly payAddress: string;
    readonly againAddress: string;
}

export function orderAddresses(
    number: string,
    accessKey: string,
): OrderAddresses {
    const key = new URLSearchParams({ [LinkParameter.Key]: accessKey });
    const again = new URLSearchParams({
        [LinkParameter.Order]: number,
        [LinkParameter.Key]: accessKey,
    });
    return {
        address: `/afrekenen/bestelling-ontvangen/${number}/?${key}`,
        payAddress: `/afrekenen/betalen/${number}/?${key}`,
        againAddress: `/account/opnieuw/?${again}`,
    };
}
