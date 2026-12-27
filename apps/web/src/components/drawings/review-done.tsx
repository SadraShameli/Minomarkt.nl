import { Drawing, type DrawingProps } from './drawing';

export function ReviewDone({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 176 160"
            width="176"
        >
            <path
                d="M24 12h128a20 20 0 0 1 20 20v76a20 20 0 0 1-20 20H78l-34 28v-28H24a20 20 0 0 1-20-20V32a20 20 0 0 1 20-20z"
                fill="var(--color-primary-500)"
            />
            <path
                d="M152 12a20 20 0 0 1 20 20v76a20 20 0 0 1-20 20h-24c14-8 22-24 22-44V36c0-10-3-18-8-24z"
                fill="var(--color-primary-600)"
            />
            <path
                d="M54 72l24 24 44-50"
                data-part="mark"
                fill="none"
                pathLength="1"
                stroke="var(--color-white)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="17"
            />
        </Drawing>
    );
}
