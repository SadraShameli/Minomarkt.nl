import type { Photo as PhotoShape } from '@minomarkt/shared/shapes/catalogue';

import { EmptyPlate } from '~/components/drawings/empty-plate';
import { Photo } from '~/components/photo/photo';
import { cn } from '~/lib/utils';

interface DishPhotoProps {
    readonly className?: string;
    readonly isFirst?: boolean;
    readonly photo: PhotoShape | null;
    readonly shape?: number;
    readonly sizes: string;
}

export function DishPhoto({
    className,
    isFirst,
    photo,
    shape = 1,
    sizes,
}: DishPhotoProps) {
    return (
        <span
            className={cn(
                'relative block aspect-square w-full overflow-clip',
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
                    isFirst={isFirst}
                    photo={photo}
                    sizes={sizes}
                />
            )}
        </span>
    );
}
