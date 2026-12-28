import { Drawing, type DrawingProps } from './drawing';

export function Heart({ className }: DrawingProps) {
    return (
        <Drawing className={className} viewBox="0 0 172 160">
            <path
                d="M88 152C40 118 12 88 12 54 12 28 32 12 52 12c16 0 28 8 36 22 8-14 20-22 36-22 20 0 40 16 40 42 0 34-28 64-76 98z"
                fill="var(--color-primary-800)"
            />
            <path
                d="M82 144C34 110 6 82 6 48 6 22 26 6 46 6c16 0 28 8 36 22C90 14 102 6 118 6c20 0 40 16 40 42 0 34-28 62-76 96z"
                fill="var(--color-primary-600)"
            />
            <path
                d="M28 50c0-14 8-22 20-23"
                fill="none"
                stroke="var(--color-primary-200)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="8"
            />
        </Drawing>
    );
}
