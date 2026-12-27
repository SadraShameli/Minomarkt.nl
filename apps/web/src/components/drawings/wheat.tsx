import { Drawing, type DrawingProps } from './drawing';

export function Wheat({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="160"
            viewBox="0 0 150 160"
            width="150"
        >
            <path
                d="M75 158V70"
                fill="none"
                stroke="var(--color-primary-800)"
                strokeLinecap="round"
                strokeWidth="8"
            />
            <path
                d="M75 6c16 14 16 34 0 50-16-16-16-36 0-50z"
                fill="var(--color-primary-500)"
            />
            <path
                d="M75 82c-4-24-20-36-42-36 0 24 16 40 42 36zM75 114c-4-24-20-36-42-36 0 24 16 40 42 36zM75 146c-4-24-20-36-42-36 0 24 16 40 42 36z"
                data-part="left-leaves"
                fill="var(--color-primary-400)"
            />
            <path
                d="M75 82c4-24 20-36 42-36 0 24-16 40-42 36zM75 114c4-24 20-36 42-36 0 24-16 40-42 36zM75 146c4-24 20-36 42-36 0 24-16 40-42 36z"
                data-part="right-leaves"
                fill="var(--color-primary-600)"
            />
        </Drawing>
    );
}
