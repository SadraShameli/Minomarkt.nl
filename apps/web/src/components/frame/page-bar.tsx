import type { ComponentProps } from 'react';

import { Bar } from './order-bar';

export function PageBar({
    holds = true,
    ...props
}: ComponentProps<typeof Bar>) {
    return <Bar data-page-bar holds={holds} {...props} />;
}

export function NoOrderBar() {
    return <span data-no-order-bar hidden />;
}
