'use client';

import { cn } from '~/lib/utils';

type PinProps = {
    readonly className?: string;
    readonly name: string;
};

export function Pin({ className, name }: PinProps) {
    return (
        <span
            className={cn(
                'relative block size-10 origin-bottom text-primary-500 in-entering:animate-enter-mark',
                className,
            )}
            data-map-pin=""
        >
            <svg
                aria-hidden
                className="size-full"
                fill="none"
                viewBox="0 0 16 16"
            >
                <path
                    clipRule="evenodd"
                    d="M3.38 10.22 8 16l4.62-5.78A6.3 6.3 0 0 0 14 6.3V6A6 6 0 0 0 2 6v.3a6.3 6.3 0 0 0 1.38 3.92M8 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4"
                    fill="currentColor"
                    fillRule="evenodd"
                />
            </svg>
            <span className="absolute top-[calc(100%+2px)] left-1/2 -translate-x-1/2 text-14-15 leading-[1.2] font-bold whitespace-nowrap text-primary-950 [-webkit-text-stroke:4px_var(--color-white)] [paint-order:stroke_fill]">
                {name}
            </span>
        </span>
    );
}
