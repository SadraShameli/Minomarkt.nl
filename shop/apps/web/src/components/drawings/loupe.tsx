import { useId } from 'react';

import { Drawing, type DrawingProps } from './drawing';
import { TurkishPizzaShapes } from './turkish-pizza-shapes';

export function Loupe({ className }: DrawingProps) {
    const id = useId();

    return (
        <Drawing className={className} viewBox="0 0 440 440">
            <defs>
                <g id={`${id}-dish`}>
                    <TurkishPizzaShapes />
                </g>
                <clipPath id={`${id}-lens`}>
                    <circle cx="156" cy="286" r="92" />
                </clipPath>
            </defs>
            <use href={`#${id}-dish`} x="40" />
            <g data-part="glass">
                <path
                    d="M88 354l-50 50"
                    stroke="var(--color-primary-500)"
                    strokeLinecap="round"
                    strokeWidth="34"
                />
                <path
                    d="M94 348l-18 18"
                    stroke="var(--color-primary-100)"
                    strokeWidth="20"
                />
                <circle
                    cx="156"
                    cy="286"
                    fill="var(--color-primary-950)"
                    r="92"
                />
                <g clipPath={`url(#${id}-lens)`}>
                    <g data-part="image">
                        <use
                            href={`#${id}-dish`}
                            transform="translate(-41.2 -200.2) scale(1.7)"
                        />
                    </g>
                </g>
                <circle
                    cx="156"
                    cy="286"
                    fill="none"
                    r="92"
                    stroke="var(--color-primary-100)"
                    strokeWidth="16"
                />
            </g>
        </Drawing>
    );
}
