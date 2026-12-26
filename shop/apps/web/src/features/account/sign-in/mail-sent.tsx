'use client';

import { type ReactNode, useEffect, useRef } from 'react';

import { DrawingName } from '~/components/drawings';
import { wholeEmailWord } from '~/components/page/title-measure';
import { unbroken } from '~/lib/unbroken';

import { AccountDrawing, DrawingShadow } from '../frame/account-drawing';

interface MailSentProps {
    readonly children?: ReactNode;
    readonly text: string;
}

export function MailSent({ children, text }: MailSentProps) {
    const place = useRef<HTMLDivElement>(null);

    useEffect(() => {
        place.current?.focus();
    }, []);

    return (
        <div
            className="grid justify-items-start gap-space-12 text-19 text-pretty outline-none"
            ref={place}
            role="status"
            tabIndex={-1}
        >
            <AccountDrawing
                className="mb-2 h-size-112 [&_svg]:h-full [&_svg]:w-auto"
                name={DrawingName.Envelope}
                shadow={DrawingShadow.Small}
            />
            <p>{unbroken(wholeEmailWord(text))}</p>
            {children}
        </div>
    );
}
