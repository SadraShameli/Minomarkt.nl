import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import Image from 'next/image';

import type { MotionStyle } from '~/components/motion/timing';
import type { Business } from '~/features/menu-designs/menu/business';
import type { MenuItem } from '~/features/menu-designs/menu/menu-item';
import { cn } from '~/lib/utils';

const PHOTO_SIZES = '640px';
const LOGO_NAME = 'Mino';
const LOGO_SIZES = '256px';

export const CaptionPlace = {
    Middle: 'middle',
    End: 'end',
    Inside: 'inside',
} as const;

export type CaptionPlace = (typeof CaptionPlace)[keyof typeof CaptionPlace];

const BELOW =
    'bottom-[calc(-18*var(--kit-unit))] bg-kit-ground px-[calc(18*var(--kit-unit))] py-[calc(6*var(--kit-unit))] text-[length:max(var(--kit-letter-min),calc(22*var(--kit-unit)))] whitespace-nowrap text-kit-ink';

const CAPTION_LOOKS: Readonly<Record<CaptionPlace, string>> = {
    [CaptionPlace.Middle]: `${BELOW} start-1/2 -translate-x-1/2 rtl:translate-x-1/2`,
    [CaptionPlace.End]: `${BELOW} end-0`,
    [CaptionPlace.Inside]:
        'bottom-[calc(24*var(--kit-unit))] start-[calc(28*var(--kit-unit))] w-max max-w-[calc(100%-56*var(--kit-unit))] bg-white px-[calc(24*var(--kit-unit))] py-[calc(8*var(--kit-unit))] text-[length:max(var(--kit-letter-min),calc(24*var(--kit-unit)))] text-primary-950',
};

interface FrameProps {
    readonly caption?: string;
    readonly captionPlace?: CaptionPlace;
    readonly className: string;
    readonly isRound?: boolean;
}

interface PhotoFrameProps extends FrameProps {
    readonly alternativeText: string;
    readonly photo: Photo | null;
}

export function PhotoFrame({
    alternativeText,
    caption = '',
    captionPlace = CaptionPlace.Middle,
    className,
    isRound = false,
    photo,
}: PhotoFrameProps) {
    if (photo === null) {
        return null;
    }
    const { address, focus } = photo;
    const focusStyle: MotionStyle = {
        '--photo-focus': focus ? `${focus.x}% ${focus.y}%` : '50% 50%',
    };
    const edge = cn(
        'border-kit-line-strong border-[length:calc(3*var(--kit-unit))]',
        isRound ? 'rounded-[50%]' : 'rounded-[calc(28*var(--kit-unit))]',
    );

    return (
        <figure
            className={cn('relative shrink-0', className)}
            data-slot="kit-photo"
        >
            <span
                aria-hidden
                className={cn(
                    edge,
                    'absolute inset-0 opacity-40',
                    isRound
                        ? '[transform:translate(calc(var(--kit-photo-shift,calc(10*var(--kit-unit)))*var(--forward)),calc(8*var(--kit-unit)))]'
                        : 'top-[calc(12*var(--kit-unit))] [transform:rotate(calc(var(--kit-photo-tilt,-3deg)*var(--forward)))]',
                )}
            />
            <span
                className={cn(
                    edge,
                    'relative z-1 block h-full overflow-hidden bg-white',
                )}
            >
                <Image
                    alt={alternativeText}
                    className="object-cover object-(--photo-focus)"
                    fill
                    loading="eager"
                    sizes={PHOTO_SIZES}
                    src={address}
                    style={focusStyle}
                />
            </span>
            {caption !== '' && (
                <figcaption
                    className={cn(
                        CAPTION_LOOKS[captionPlace],
                        'border-kit-line-strong absolute z-2 ms-[20px] rounded-pill border-[length:calc(2*var(--kit-unit))] leading-[1.2] font-bold',
                    )}
                >
                    {caption}
                </figcaption>
            )}
        </figure>
    );
}

interface DishPhotoProps extends Omit<FrameProps, 'caption'> {
    readonly hasName?: boolean;
    readonly item: MenuItem | null;
}

export function DishPhoto({ hasName = false, item, ...frame }: DishPhotoProps) {
    return (
        item && (
            <PhotoFrame
                {...frame}
                alternativeText={item.title}
                caption={hasName ? item.title : ''}
                photo={item.image}
            />
        )
    );
}

export function FillingPhoto({ item }: { readonly item: MenuItem | null }) {
    return (
        item && (
            <div className="[container-type:size] min-h-0 flex-[1_1_0%] overflow-hidden">
                <DishPhoto
                    captionPlace={CaptionPlace.Inside}
                    className="mx-[calc(10*var(--kit-unit))] mt-[calc(16*var(--kit-unit))] h-[calc(100%-34*var(--kit-unit))] w-[calc(100%-20*var(--kit-unit))] [--kit-photo-tilt:2deg] [@container_(max-height:90px)]:hidden [@container_(min-aspect-ratio:3/1)]:hidden"
                    hasName
                    item={item}
                />
            </div>
        )
    );
}

export function ShopLogo({
    business: { logo },
    className,
}: {
    readonly business: Business;
    readonly className: string;
}) {
    if (!logo?.width || !logo.height) {
        return null;
    }
    return (
        <Image
            alt={LOGO_NAME}
            className={className}
            height={logo.height}
            loading="eager"
            sizes={LOGO_SIZES}
            src={logo.address}
            width={logo.width}
        />
    );
}
