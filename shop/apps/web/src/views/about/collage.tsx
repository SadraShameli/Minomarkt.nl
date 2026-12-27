import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Photo } from '~/components/photo/photo';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { PanelTitle } from '~/views/parts/panel-title';
import type { PageGallery } from '~/views/parts/photo-strip';

const FRAME = 'relative overflow-clip rounded-[28px] desktop:rounded-[44px]';
const MIDDLE =
    'col-span-full mt-[11px] h-[54vw] desktop:mt-0 desktop:h-[270px] desktop:self-start desktop:[grid-area:2/2] narrow:aspect-4/3 narrow:h-auto narrow:[grid-area:1/2]';
const SIDE =
    'row-start-3 h-[60vw] desktop:row-span-2 desktop:row-start-1 desktop:aspect-3/5 desktop:h-auto desktop:self-center narrow:row-span-1 narrow:row-start-2 narrow:aspect-4/3';
const LEFT = 'desktop:col-start-1 [--drift-start:-5.3%]';
const RIGHT = 'desktop:col-start-3 narrow:col-start-2 [--drift-start:0%]';

const MIDDLE_SHAPE = 1.45;
const SIDE_SHAPE = 0.6;
const MIDDLE_SIZES =
    '(max-width: 50em) calc(100vw - 40px), (max-width: 73.75em) calc(50vw - 48px), 38.5vw';
const SIDE_SIZES =
    '(max-width: 50em) calc(50vw - 25px), (max-width: 73.75em) calc(50vw - 48px), 27vw';

export const COLLAGE_PHOTOS = 3;

export function Collage({
    gallery: { photos, text, title },
}: {
    readonly gallery: PageGallery;
}) {
    return (
        <div className="grid grid-cols-2 gap-[11px] desktop:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1fr)] desktop:grid-rows-[auto_auto] desktop:gap-10 narrow:grid-cols-2 narrow:gap-6">
            <div className="col-span-full desktop:self-end desktop:[grid-area:1/2] narrow:self-center narrow:[grid-area:1/1]">
                <PanelTitle>{title}</PanelTitle>
                {text && (
                    <Enter
                        className="mt-3 text-pretty desktop:mt-5 desktop:text-[20px]"
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        {unbroken(text)}
                    </Enter>
                )}
            </div>
            {photos.map((photo, place) => {
                const isMiddle = place === 1;
                return (
                    <div
                        className={cn(
                            FRAME,
                            isMiddle ? MIDDLE : SIDE,
                            !isMiddle && (place === 0 ? LEFT : RIGHT),
                        )}
                        key={photo.id}
                    >
                        <div
                            className={cn(
                                'relative h-full',
                                !isMiddle && 'collage-drift',
                            )}
                        >
                            <Photo
                                boxShape={isMiddle ? MIDDLE_SHAPE : SIDE_SHAPE}
                                photo={photo}
                                sizes={isMiddle ? MIDDLE_SIZES : SIDE_SIZES}
                            />
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
