'use client';

import { type CSSProperties, useEffect, useState } from 'react';

import { followPage, keyboardHeight } from '~/lib/follow-page';

export function KeyboardRoom() {
    const [height, setHeight] = useState(0);

    useEffect(
        () =>
            followPage({
                hear: () => setHeight(keyboardHeight()),
                moves: [],
                seesKeyboard: true,
            }),
        [],
    );

    return (
        <div
            aria-hidden
            className="hidden h-(--keyboard-room) in-[footer:has(input:focus)]:block"
            style={{ '--keyboard-room': `${height}px` } as CSSProperties}
        />
    );
}
