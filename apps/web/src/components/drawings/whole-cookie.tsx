import { useId } from 'react';

import { Drawing, type DrawingProps } from './drawing';

export function WholeCookie({ className }: DrawingProps) {
    const id = useId();

    return (
        <Drawing
            className={className}
            height="176"
            viewBox="0 0 184 176"
            width="184"
        >
            <mask
                height="200"
                id={`${id}-whole-cookie`}
                maskUnits="userSpaceOnUse"
                width="210"
                x="-10"
                y="-10"
            >
                <path d="M-10-10h210v200H-10z" fill="var(--color-white)" />
                <circle cx="112" cy="22" data-part="bite" r="42" />
                <circle cx="138" cy="54" data-part="bite" r="41" />
                <circle cx="164" cy="84" data-part="bite" r="42" />
            </mask>
            <g mask={`url(#${id}-whole-cookie)`}>
                <circle
                    cx="86"
                    cy="91"
                    fill="var(--color-primary-700)"
                    r="80"
                />
                <circle
                    cx="86"
                    cy="84"
                    fill="var(--color-primary-400)"
                    r="80"
                />
                <circle
                    cx="85"
                    cy="84"
                    fill="var(--color-primary-300)"
                    r="66"
                />
                <circle
                    cx="122"
                    cy="62"
                    fill="var(--color-primary-900)"
                    r="11"
                />
            </g>
        </Drawing>
    );
}
