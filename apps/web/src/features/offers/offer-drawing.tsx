import Image, { type StaticImageData } from 'next/image';

import burger from '~/components/drawings/files/burger.svg';
import pizza from '~/components/drawings/files/pizza.svg';
import turkishPizza from '~/components/drawings/files/turkish-pizza.svg';
import { NamedDrawing } from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { cn } from '~/lib/utils';

const RICHER: Partial<Readonly<Record<DrawingName, StaticImageData>>> = {
    [DrawingName.Burger]: burger,
    [DrawingName.DishPizza]: pizza,
    [DrawingName.TurkishPizza]: turkishPizza,
};

export function OfferDrawing({
    className,
    name,
}: {
    readonly className?: string;
    readonly name: DrawingName;
}) {
    const richer = RICHER[name];

    return richer ? (
        <Image
            alt=""
            className={cn('block h-auto w-full', className)}
            draggable={false}
            src={richer}
            unoptimized
        />
    ) : (
        <NamedDrawing
            className={cn('[&_svg]:h-auto [&_svg]:w-full', className)}
            name={name}
        />
    );
}
