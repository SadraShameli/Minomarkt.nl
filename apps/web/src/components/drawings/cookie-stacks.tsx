import { useId } from 'react';

import { Drawing, type DrawingProps } from './drawing';

export function CookieStacks({ className }: DrawingProps) {
    const id = useId();

    return (
        <Drawing
            className={className}
            hasShadow
            height="130"
            viewBox="6 0 188 130"
            width="188"
        >
            <defs>
                <g id={`${id}-slab-1`}>
                    <path
                        d="M140.7 106.9q21-4 42-1.2 6.2 7.8 1 15.3-22 3.4-44 .2-6.4-7.7 1-15.2z"
                        fill="var(--color-primary-500)"
                        transform="translate(0 4)"
                    />
                    <path
                        d="M140.7 106.9q21-4 42-1.2 6.2 7.8 1 15.3-22 3.4-44 .2-6.4-7.7 1-15.2z"
                        fill="var(--color-primary-300)"
                    />
                    <path
                        d="M148.9 113.2q-.8 1.5-2.8 1.9-2 .3-2.6-1.6-.6-1.8-.2-4.1 .4-2.2 2.8-2 2.5.3 3.1 2.3 .5 2-.3 3.5z"
                        fill="var(--color-primary-900)"
                    />
                    <path
                        d="M164.4 114.6q-1.6 1.5-3.7 2.1-2.1.7-3.3-1.4-1.3-2.2.1-4 1.5-1.9 3.4-1.6 2 .4 3.5 1.9 1.5 1.5 0 3z"
                        fill="var(--color-primary-900)"
                    />
                    <path
                        d="M180.8 115.7q-.8 2.2-3.2 2-2.5-.3-3.7-2.2-1.2-2 0-4.1 1.2-2.1 3.4-1.8 2.2.2 3.3 2.1 1 1.8.2 4z"
                        fill="var(--color-primary-900)"
                    />
                </g>
                <g id={`${id}-slab-2`}>
                    <path
                        d="M142.7 86.7q21-2.9 42-.2 7.6 8 1 15.1-22 3.6-44 1.3-6.8-8.4 1-15.9z"
                        fill="var(--color-primary-500)"
                        transform="translate(0 4)"
                    />
                    <path
                        d="M142.7 86.7q21-2.9 42-.2 7.6 8 1 15.1-22 3.6-44 1.3-6.8-8.4 1-15.9z"
                        fill="var(--color-primary-300)"
                    />
                    <path
                        d="M154.1 95.8q-1 2.2-3.4 1.9-2.5-.2-4-2.2-1.6-2-.3-4.4 1.3-2.4 3.9-2 2.5.4 3.6 2.4 1.1 2 .2 4.3z"
                        fill="var(--color-primary-900)"
                    />
                    <path
                        d="M167.4 96.8q-1.1 2.4-3.5 1.6-2.3-.7-3.1-2.4-.9-1.7-.3-3.7 .6-2.1 2.8-1.8 2.2.3 3.7 2.1 1.5 1.7.4 4.2z"
                        fill="var(--color-primary-900)"
                    />
                    <path
                        d="M182.4 95.4q-1.8 1.5-3.5 1.6-1.8 0-2.8-1.5-1-1.6 0-3.1 1-1.5 2.9-1.8 2-.3 3.6 1.5 1.6 1.8-.2 3.3z"
                        fill="var(--color-primary-800)"
                    />
                </g>
                <g id={`${id}-slab-3`}>
                    <path
                        d="M143.3 67.1q21-.9 42 .4 8.3 8 1 14.1-22 4.3-44 2.5-6.9-8.6 1-16.1z"
                        fill="var(--color-primary-500)"
                        transform="translate(0 4)"
                    />
                    <path
                        d="M143.3 67.1q21-.9 42 .4 8.3 8 1 14.1-22 4.3-44 2.5-6.9-8.6 1-16.1z"
                        fill="var(--color-primary-300)"
                    />
                    <path
                        d="M153.7 76.2q-.9 2.3-3.2 1.8-2.3-.6-3.1-2.3-.8-1.8 0-3.5 .7-1.8 3.1-2.4 2.4-.5 3.2 1.8 .9 2.3 0 4.6z"
                        fill="var(--color-primary-800)"
                    />
                    <path
                        d="M167.4 75.2q-1.8 1.6-3.9 2-2.1.4-3.2-1.6-1.1-2-.1-4.2 1.1-2.1 3.4-1.8 2.3.2 3.9 2.1 1.6 1.9-.1 3.5z"
                        fill="var(--color-primary-900)"
                    />
                    <path
                        d="M181.9 76.6q-1.1 1.6-2.9 1.5-1.8-.1-3.6-1.6-1.8-1.5-.3-3.5 1.5-2 3.9-2.1 2.4-.2 3.2 2 .8 2.1-.3 3.7z"
                        fill="var(--color-primary-800)"
                    />
                </g>
            </defs>
            <use href={`#${id}-slab-1`} x="-126.8" y="-2.2" />
            <use href={`#${id}-slab-2`} x="-128.4" y="-0.5" />
            <use href={`#${id}-slab-3`} x="-63.8" y="39.7" />
            <use href={`#${id}-slab-1`} x="-60.1" y="-21.1" />
            <use href={`#${id}-slab-2`} x="-65.8" y="-20.2" />
            <use href={`#${id}-slab-3`} x="-65.0" y="-17.2" />
            <use href={`#${id}-slab-1`} x="0.0" y="0.0" />
            <use href={`#${id}-slab-2`} x="0.0" y="0.0" />
            <use href={`#${id}-slab-3`} x="0.0" y="0.0" />
            <use href={`#${id}-slab-1`} x="1.7" y="-56.7" />
            <use href={`#${id}-slab-2`} x="-0.0" y="-57.6" />
            <use href={`#${id}-slab-3`} x="-2.6" y="-57.3" />
        </Drawing>
    );
}
