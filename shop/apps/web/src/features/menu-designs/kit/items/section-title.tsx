import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';

interface SectionTitleProps {
    readonly aside?: ReactNode;
    readonly hasLine?: boolean;
    readonly intro?: string;
    readonly staysOnLine?: boolean;
    readonly title: string;
}

export function SectionTitle({
    aside,
    hasLine = false,
    intro = '',
    staysOnLine = false,
    title,
}: SectionTitleProps) {
    return (
        <div className="flex flex-col">
            <h2 className="mb-[calc(var(--kit-title-space,0px)*var(--kit-fit,1))] flex items-center gap-[calc(14*var(--kit-fit-unit))] text-[length:max(var(--kit-heading-min),calc(var(--kit-title-size,calc(30*var(--kit-unit)))*var(--kit-fit,1)))] leading-[1.1] font-bold text-balance text-(--kit-title-color,var(--kit-heading))">
                <span
                    className={cn(
                        staysOnLine &&
                            'min-w-0 overflow-hidden whitespace-nowrap',
                    )}
                    data-fit-name={staysOnLine || undefined}
                >
                    {title}
                </span>
                {hasLine && (
                    <span
                        aria-hidden
                        className="h-px flex-[1_1_0%] bg-kit-line"
                    />
                )}
                {aside && (
                    <span className="ml-auto text-[length:max(var(--kit-letter-min),calc(24*var(--kit-fit-unit)))] text-kit-quiet">
                        {aside}
                    </span>
                )}
            </h2>
            {intro !== '' && (
                <p className="mt-[calc(10*var(--kit-fit-unit))] mb-[calc(8*var(--kit-fit-unit))] text-[length:max(var(--kit-letter-min),calc(22*var(--kit-fit-unit)))] leading-[1.3] font-medium text-pretty text-kit-quiet">
                    {intro}
                </p>
            )}
        </div>
    );
}

export function Subtitle({ text }: { readonly text: string }) {
    return (
        text !== '' && (
            <p className="text-[length:max(var(--kit-letter-min),calc(var(--kit-subtitle-size,28px)*var(--kit-scale,1)))] leading-[1.2] font-medium text-pretty text-kit-quiet">
                {text}
            </p>
        )
    );
}
