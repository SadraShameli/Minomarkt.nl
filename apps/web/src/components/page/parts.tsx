import type { ReactNode } from 'react';

import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

interface PartsProps {
    readonly className?: string;
    readonly parts: readonly ReactNode[];
}

export function Parts({ className, parts }: PartsProps) {
    return (
        <span className={cn('block overflow-clip', className)}>
            <span className="-ms-[1.1em] flex flex-wrap">
                {parts.map((part, place) => (
                    <span
                        className="relative ps-[1.1em] whitespace-nowrap before:absolute before:start-[0.4em] before:content-['·'_/_''] large-text:whitespace-normal"
                        key={place}
                    >
                        {typeof part === 'string' ? unbroken(part) : part}
                    </span>
                ))}
            </span>
        </span>
    );
}
