import { Photo as PhotoShape } from '@minomarkt/shared/shapes/catalogue';
import { useTranslations } from 'next-intl';
import * as z from 'zod';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { MovingRow } from '~/components/page/moving-row';
import { Photo } from '~/components/photo/photo';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import { cn } from '~/lib/utils';
import type { ContentBlock } from '~/server/content-view';

import { Words } from './block-values';
import { PanelTitle } from './panel-title';

const Values = z.object({
    photos: z.array(PhotoShape),
    text: Words,
    title: Words,
});

export interface PageGallery {
    readonly photos: readonly PhotoView[];
    readonly text: string;
    readonly title: string;
}

export function galleryOf(block: ContentBlock | null): PageGallery | null {
    if (block === null) {
        return null;
    }
    const { photos, ...words } = Values.parse(block);
    return photos.length === 0
        ? null
        : {
              ...words,
              photos: photos.map((photo) => ({
                  ...photo,
                  alternativeText: photo.alternativeText || words.title,
              })),
          };
}

interface StripLook {
    readonly card?: string;
    readonly className?: string;
    readonly photo: string;
    readonly sizes: (shape: number) => string;
    readonly track: string;
}

export const StripKind = {
    Store: 'store',
    Usual: 'usual',
} as const;

export type StripKind = (typeof StripKind)[keyof typeof StripKind];

const LOOKS: Readonly<Record<StripKind, StripLook>> = {
    [StripKind.Store]: {
        card: 'max-desktop:w-[calc((100vw-var(--spacing-gutter))/1.17-12px)] min-[480px]:max-desktop:w-[calc((100vw-var(--spacing-gutter))/1.6-12px)] min-[640px]:max-desktop:w-[calc((100vw-var(--spacing-gutter))/2.3-12px)] low:w-[calc((100vw-var(--spacing-gutter))/1.6-16px)] low:min-[1100px]:w-[calc((100vw-var(--spacing-gutter))/2.3-16px)] low:min-[1700px]:w-[calc((100vw-var(--spacing-gutter))/2.7-16px)]',
        className:
            'smallest:[&_p]:mt-2 smallest:[&_p]:text-[16px] smallest:[&_p]:leading-[1.35]',
        photo: 'max-desktop:aspect-4/5 max-desktop:h-auto max-desktop:w-full desktop:h-[clamp(300px,100svh-438px,620px)] low:aspect-3/2 low:h-auto low:w-full',
        sizes: (shape) =>
            `(max-width: 29.9375em) calc(${shape} * (107vw - 36px)), (max-width: 50em) calc(${shape} * (78.2vw - 24px)), calc(${shape} * clamp(420px, 100svh - 438px, 620px))`,
        track: 'short:mt-3.5 desktop:mt-10 desktop:gap-4 low:mt-7',
    },
    [StripKind.Usual]: {
        photo: 'max-desktop:h-[70vw] max-desktop:w-[82vw]',
        sizes: (shape) =>
            `(max-width: 50em) max(82vw, ${shape} * 70vw), calc(${shape} * min(560px, 64svh))`,
        track: 'short:mt-5 desktop:mt-12 desktop:gap-4',
    },
};

const PHOTO =
    'block max-w-none rounded-[28px] object-cover desktop:h-[min(560px,64svh)] desktop:w-auto desktop:max-w-[calc(100vw-2*var(--spacing-gutter)-60px)] desktop:rounded-[44px]';

function shapeOf({ height, width }: PhotoView): number {
    return height && width ? Number((width / height).toFixed(3)) : 1;
}

export function PhotoStrip({
    gallery: { photos, text, title },
    kind = StripKind.Usual,
}: {
    readonly gallery: PageGallery;
    readonly kind?: StripKind;
}) {
    const t = useTranslations('common.views');
    const look = LOOKS[kind];

    return (
        <MovingRow
            cardClassName={look.card}
            className={look.className}
            heading={<PanelTitle>{title}</PanelTitle>}
            label={title || t('photos')}
            names={{ next: t('nextPhotos'), previous: t('previousPhotos') }}
            text={text}
            trackClassName={look.track}
        >
            {photos.map((photo) => (
                <Enter effect={EntranceEffect.Card} key={photo.id}>
                    <Photo
                        className={cn(PHOTO, look.photo)}
                        photo={photo}
                        sizes={look.sizes(shapeOf(photo))}
                    />
                </Enter>
            ))}
        </MovingRow>
    );
}
