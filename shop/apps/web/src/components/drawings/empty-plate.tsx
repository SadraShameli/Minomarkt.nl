import { Drawing, type DrawingProps } from './drawing';

export function EmptyPlate({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <circle cx="80" cy="80" fill="var(--color-primary-200)" r="74" />
            <circle cx="80" cy="80" fill="var(--color-white)" r="66" />
            <circle cx="80" cy="80" fill="var(--color-primary-100)" r="44" />
        </Drawing>
    );
}
