import { Drawing, type DrawingProps } from './drawing';

export function Pizza({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 172 160"
            width="172"
        >
            <path
                d="M80 80 150.21 50.92A76 76 0 1 1 109.08 9.79Z"
                fill="var(--color-primary-500)"
            />
            <path
                d="M80 80 138.2 55.89A63 63 0 1 1 104.11 21.8Z"
                fill="var(--color-primary-200)"
            />
            <circle cx="62" cy="38" fill="var(--color-primary-700)" r="10.5" />
            <circle cx="36" cy="66" fill="var(--color-primary-700)" r="10.5" />
            <circle cx="40" cy="104" fill="var(--color-primary-700)" r="10.5" />
            <circle cx="74" cy="122" fill="var(--color-primary-700)" r="10.5" />
            <circle
                cx="110"
                cy="110"
                fill="var(--color-primary-700)"
                r="10.5"
            />
            <circle cx="124" cy="82" fill="var(--color-primary-700)" r="10.5" />
            <circle cx="78" cy="80" fill="var(--color-primary-700)" r="10.5" />
            <circle
                cx="58"
                cy="62"
                fill="none"
                r="4.5"
                stroke="var(--color-primary-950)"
                strokeWidth="4"
            />
            <circle
                cx="56"
                cy="88"
                fill="none"
                r="4.5"
                stroke="var(--color-primary-950)"
                strokeWidth="4"
            />
            <circle
                cx="92"
                cy="102"
                fill="none"
                r="4.5"
                stroke="var(--color-primary-950)"
                strokeWidth="4"
            />
            <circle
                cx="98"
                cy="76"
                fill="none"
                r="4.5"
                stroke="var(--color-primary-950)"
                strokeWidth="4"
            />
            <circle
                cx="56"
                cy="120"
                fill="none"
                r="4.5"
                stroke="var(--color-primary-950)"
                strokeWidth="4"
            />
            <circle
                cx="84"
                cy="34"
                fill="none"
                r="4.5"
                stroke="var(--color-primary-950)"
                strokeWidth="4"
            />
            <g transform="translate(9 -9)">
                <g data-part="slice">
                    <path
                        d="M80 80 109.08 9.79A76 76 0 0 1 150.21 50.92Z"
                        fill="var(--color-primary-500)"
                    />
                    <path
                        d="M80 80 104.11 21.8A63 63 0 0 1 138.2 55.89Z"
                        fill="var(--color-primary-200)"
                    />
                    <circle
                        cx="114"
                        cy="46"
                        fill="var(--color-primary-700)"
                        r="10.5"
                    />
                </g>
            </g>
        </Drawing>
    );
}
