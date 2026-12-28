import type { Photo as PhotoShape } from '@minomarkt/shared/shapes/catalogue';

import { EmptyPlate } from '~/components/drawings/empty-plate';
import { PhotoOpens } from '~/components/motion/photo-opens';
import { Photo } from '~/components/photo/photo';
import { cn } from '~/lib/utils';

interface DishPhotoProps {
    readonly className?: string;
    readonly isEarly?: boolean;
    readonly isFirst?: boolean | undefined;
    readonly order?: number;
    readonly photo: PhotoShape | null;
    readonly shape?: number | undefined;
    readonly sizes: string;
}

export function DishPhoto({
    className,
    isEarly,
    isFirst,
    order,
    photo,
    shape = 1,
    sizes,
}: DishPhotoProps) {
    return (
        <PhotoOpens
            className={cn(
                'relative block aspect-square w-full overflow-clip',
                photo === null &&
                    'grid place-items-center bg-primary-300 [&>svg]:size-3/5',
                className,
            )}
            order={order}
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
        </PhotoOpens>
    );
}
