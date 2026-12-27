import type { ComponentProps } from 'react';

export function LeafIcon(props: ComponentProps<'svg'>) {
    return (
        <svg aria-hidden fill="currentColor" viewBox="0 0 512 512" {...props}>
            <path d="M106 348.8A323 323 0 0 1 291.8 91.5 276 276 0 0 0 199.9 0a291.4 291.4 0 0 0-86 463c-9.4-37-12.2-75.7-7.9-114.2" />
            <path d="M439.5 93.3a291.4 291.4 0 0 0-276.2 416.1l6.3.9a277.7 277.7 0 0 0 269.9-417M291 345.3c-48.6 75.2-93.8 132.4-101 127.7s26.5-69.3 75-144.5c48.7-75.2 93.8-132.4 101-127.8 7 4.6-26.5 69.3-75.1 144.5" />
        </svg>
    );
}
