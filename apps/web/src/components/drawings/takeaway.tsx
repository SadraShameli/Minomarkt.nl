import { Drawing, type DrawingProps } from './drawing';

export function Takeaway({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="186"
            viewBox="56 174 200 186"
            width="200"
        >
            <path
                d="M56 196 94 174h162l-36 22z"
                fill="var(--color-primary-900)"
            />
            <path
                d="M220 196 256 174v158a9 9 0 0 1-5 8l-31 20z"
                fill="var(--color-primary-600)"
            />
            <path
                d="M220 196 238 185v163l-18 12z"
                fill="var(--color-primary-700)"
                opacity=".45"
            />
            <path
                d="M56 196h164v164H66a10 10 0 0 1-10-10z"
                fill="var(--color-primary-500)"
            />
            <path d="M56 196h164v14H56z" fill="var(--color-primary-400)" />
            <path
                d="M98 203c0 74 80 74 80 0"
                data-part="handle"
                fill="none"
                stroke="var(--color-primary-100)"
                strokeLinecap="round"
                strokeWidth="10"
            />
            <circle cx="98" cy="203" fill="var(--color-primary-800)" r="8" />
            <circle cx="178" cy="203" fill="var(--color-primary-800)" r="8" />
        </Drawing>
    );
}
