import { Drawing, type DrawingProps } from './drawing';
import { WholePizzaShapes } from './whole-pizza-shapes';

export function MissingPizza({ className }: DrawingProps) {
    return (
        <Drawing className={className} viewBox="0 0 400 404">
            <WholePizzaShapes />
        </Drawing>
    );
}
