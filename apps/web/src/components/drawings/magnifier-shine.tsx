import { Drawing, type DrawingProps } from './drawing';

export function MagnifierShine({ className }: DrawingProps) {
    return (
        <Drawing className={className} viewBox="0 0 300 300">
            <path
                d="M52 92a72 72 0 0 1 36-38"
                fill="none"
                stroke="var(--color-white)"
                strokeLinecap="round"
                strokeWidth="10"
            />
        </Drawing>
    );
}
