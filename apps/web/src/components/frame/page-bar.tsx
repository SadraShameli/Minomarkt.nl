'use client';

import { type ComponentProps, useRef } from 'react';

import { Bar } from './order-bar';
import { useShownMark } from './use-shown-mark';

export function PageBar({
    holds = true,
    ...props
}: Omit<ComponentProps<typeof Bar>, 'isOfPage'>) {
    return <Bar holds={holds} isOfPage {...props} />;
}

export function NoOrderBar() {
    const mark = useRef<HTMLSpanElement>(null);
    useShownMark(mark, 'data-no-order-bar');

    return <span data-no-order-bar="" hidden ref={mark} />;
}
