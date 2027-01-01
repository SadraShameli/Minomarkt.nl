'use client';

import { type ReactNode, useEffect, useRef } from 'react';

import { Envelope } from '~/components/drawings/envelope';
import { wholeEmailWord } from '~/components/page/title-measure';
import { unbroken } from '~/lib/unbroken';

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
            className="grid justify-items-start gap-space-11-12 text-17-19 text-pretty outline-none"
            ref={place}
            role="status"
            tabIndex={-1}
        >
            <span className="mb-2 block h-size-96-112 [&>svg]:overflow-visible">
                <Envelope className="h-full w-auto drop-shadow-[0_10px_9px] drop-shadow-primary-950/26" />
            </span>
            <p>{unbroken(wholeEmailWord(text))}</p>
            {children}
        </div>
    );
}
