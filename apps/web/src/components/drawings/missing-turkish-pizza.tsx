import { Drawing, type DrawingProps } from './drawing';
import { TurkishPizzaShapes } from './turkish-pizza-shapes';

export function MissingTurkishPizza({ className }: DrawingProps) {
    return (
        <Drawing className={className} viewBox="0 0 400 404">
            <TurkishPizzaShapes />
        </Drawing>
    );
}
