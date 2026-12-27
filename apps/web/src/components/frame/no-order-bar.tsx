'use client';

import { useRef } from 'react';

import { useShownMark } from './use-shown-mark';

export function NoOrderBar() {
    const mark = useRef<HTMLSpanElement>(null);
    useShownMark(mark, 'data-no-order-bar');

    return <span data-no-order-bar="" hidden ref={mark} />;
}
