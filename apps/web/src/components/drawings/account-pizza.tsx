import { Drawing, type DrawingProps } from './drawing';
import { WholePizzaShapes } from './whole-pizza-shapes';

export function AccountPizza({ className }: DrawingProps) {
    return (
        <Drawing className={className} viewBox="-4 -4 408 412">
            <WholePizzaShapes />
        </Drawing>
    );
}
