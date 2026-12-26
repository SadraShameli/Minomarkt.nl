import { Drawing, type DrawingProps } from './drawing';

export function Review({ className }: DrawingProps) {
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
            <g data-part="mark">
                <path
                    d="M80 14c5 0 8 3 10 7l16 33 36 5c10 2 13 12 6 19l-26 26 6 36c1 10-8 16-17 12L80 135l-31 17c-9 4-18-2-17-12l6-36-26-26c-7-7-4-17 6-19l36-5 16-33c2-4 5-7 10-7z"
                    fill="var(--color-white)"
                    transform="translate(39 21) scale(.6)"
                />
            </g>
        </Drawing>
    );
}
