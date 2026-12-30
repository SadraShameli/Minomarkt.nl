import type { ComponentType, ReactNode } from 'react';

import type { DrawingProps } from '~/components/drawings/drawing';
import { NamedDrawing } from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { cn } from '~/lib/utils';

import { RichBurger, RichPizza, RichTurkishPizza } from './rich-drawings';

type RichDrawing = ComponentType<{
    readonly children: ReactNode;
    readonly part: DrawingProps;
}>;

const RICHER: Partial<Readonly<Record<DrawingName, RichDrawing>>> = {
    [DrawingName.Burger]: RichBurger,
    [DrawingName.DishPizza]: RichPizza,
    [DrawingName.TurkishPizza]: RichTurkishPizza,
};

const SHAPE = '[&_svg]:h-auto [&_svg]:w-full';

export function OfferDrawing({
    className,
    name,
}: {
    readonly className?: string;
    readonly name: DrawingName;
}) {
    const Richer = RICHER[name];

    return Richer ? (
        <span className={cn('block aspect-square', SHAPE, className)}>
            <Richer part={{}}>
                <span className="block aspect-square" />
            </Richer>
        </span>
    ) : (
        <NamedDrawing className={cn(SHAPE, className)} name={name} />
    );
}
