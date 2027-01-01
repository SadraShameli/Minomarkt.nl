import type { Photo as PhotoShape } from '@minomarkt/shared/shapes/catalogue';

import { EmptyPlate } from '~/components/drawings/empty-plate';
import { Photo } from '~/components/photo/photo';
import { cn } from '~/lib/utils';

interface DishPhotoProps {
    readonly className?: string;
    readonly isEarly?: boolean;
    readonly isFirst?: boolean | undefined;
    readonly photo: PhotoShape | null;
    readonly shape?: number | undefined;
    readonly sizes: string;
}

export function DishPhoto({
    className,
    isEarly,
    isFirst,
    photo,
    shape = 1,
    sizes,
}: DishPhotoProps) {
    return (
        <span
            className={cn(
                'relative block aspect-square w-full overflow-clip rounded-(--photo-corner)',
                photo === null &&
                    'grid place-items-center bg-primary-300 [&>svg]:size-3/5',
                className,
            )}
        >
            {photo === null ? (
                <EmptyPlate />
            ) : (
                <Photo
                    boxShape={shape}
                    isEarly={isEarly}
                    isFirst={isFirst}
                    photo={photo}
                    sizes={sizes}
                />
            )}
        </span>
    );
}
