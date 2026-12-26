import type { LinkAddress } from '@minomarkt/emails/lib/addresses';

import type { CustomerOrder } from '../orders/read/customer-order.ts';

const MOST_DISHES = 5;

const FROM_THE_MAIL = {
    utm_source: 'review_request',
    utm_medium: 'email',
} as const;

export function stopAddresses(accessKey: string): {
    readonly stopAddress: LinkAddress;
    readonly stopAtOnceAddress: LinkAddress;
} {
    const key = new URLSearchParams({ key: accessKey });
    return {
        stopAddress: `/afmelden/?${key}`,
        stopAtOnceAddress: `/api/afmelden?${key}`,
    };
}

export function dishesToReview(
    { lines }: Pick<CustomerOrder, 'lines'>,
    accessKey: string,
) {
    const parts = new URLSearchParams({ ...FROM_THE_MAIL, key: accessKey });
    const visible = new Map(
        lines.flatMap(({ address, dishId, name, photo }) =>
            address === null || dishId === null
                ? []
                : [
                      [
                          dishId,
                          {
                              address: `/product/${address}/?${parts}#reviews`,
                              name,
                              photo,
                          },
                      ] as const,
                  ],
        ),
    );
    return [...visible.values()].slice(0, MOST_DISHES);
}
