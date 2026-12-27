import type { Photo as DishPhoto } from '@minomarkt/shared/shapes/catalogue';

import { PhotoOpens } from '~/components/motion/photo-opens';
import { Photo } from '~/components/photo/photo';
import { cn } from '~/lib/utils';

const ROW =
    'order-first grid grid-cols-3 gap-2 [--photo-height:calc(190px+var(--account-room)*0.55)] smallest:hidden min-[561px]:order-none min-[561px]:self-center desktop:w-[min(34vw,500px,var(--photo-height)*2)] desktop:grid-cols-2 desktop:gap-3 [@media(max-width:560px)_and_(max-height:700px)]:grid-cols-[repeat(3,44px)]!';

const SHAPES: Readonly<Record<number, string>> = {
    1: 'max-desktop:grid-cols-2 desktop:w-[min(34vw,500px,var(--photo-height))] desktop:grid-cols-1',
    2: 'max-desktop:grid-cols-2',
    3: 'desktop:w-[min(34vw,500px,var(--photo-height)*1.5)] desktop:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]',
};

const PHOTO =
    'relative block aspect-square overflow-clip [--photo-corner:17px] desktop:[--photo-corner:28px] [@media(max-width:560px)_and_(max-height:700px)]:[--photo-corner:14px]';

const BIG_SIZES = '(max-width: 50em) 120px, 320px';
const SMALL_SIZES = '(max-width: 50em) 120px, 160px';

export function OrderPhotos({
    photos,
}: {
    readonly photos: readonly DishPhoto[];
}) {
    const isTrio = photos.length === 3;

    return (
        photos.length > 0 && (
            <div aria-hidden className={cn(ROW, SHAPES[photos.length])}>
                {photos.map((photo, place) => {
                    const isBeside = isTrio && place > 0;
                    return (
                        <PhotoOpens
                            className={cn(
                                PHOTO,
                                isTrio && place === 0 && 'desktop:row-span-2',
                                isBeside &&
                                    'desktop:aspect-auto desktop:h-0 desktop:min-h-full',
                            )}
                            key={photo.id}
                            order={place}
                        >
                            <Photo
                                boxShape={1}
                                isEarly
                                isFirst={place === 0}
                                photo={{ ...photo, alternativeText: '' }}
                                sizes={isBeside ? SMALL_SIZES : BIG_SIZES}
                            />
                        </PhotoOpens>
                    );
                })}
            </div>
        )
    );
}
