import { Drawing, type DrawingProps } from './drawing';

export function OrderBagBack({ className }: DrawingProps) {
    return (
        <Drawing className={className} viewBox="0 0 310 360">
            <path
                d="M56 196 94 174h162l-36 22z"
                fill="var(--color-primary-900)"
            />
        </Drawing>
    );
}
