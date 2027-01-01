import Image from 'next/image';

import type { PhotoView } from '~/content/utilities/photo-from-media';

import { sizesFor } from './sizes';

interface PhotoProps {
    readonly boxShape?: number;
    readonly className?: string | undefined;
    readonly isEarly?: boolean | undefined;
    readonly isFirst?: boolean | undefined;
    readonly isHeld?: boolean | undefined;
    readonly photo: PhotoView;
    readonly sizes: string;
}

const FIRST_OF_PAGE = { fetchPriority: 'high', loading: 'eager' } as const;
const WITH_THE_PAGE = { loading: 'eager' } as const;
const COMES_NEAR = {
    'data-far': '',
    loading: 'lazy',
    suppressHydrationWarning: true,
} as const;
const HELD = { ...COMES_NEAR, 'data-held': '' } as const;
const ALWAYS_THE_SAME = 'photo';

function loadingOf(isFirst: boolean, isEarly: boolean, isHeld: boolean) {
    if (isHeld) {
        return HELD;
    }
    if (isFirst) {
        return FIRST_OF_PAGE;
    }
    return isEarly ? WITH_THE_PAGE : COMES_NEAR;
}

export function Photo({
    boxShape,
    className,
    isEarly = false,
    isFirst = false,
    isHeld = false,
    photo,
    sizes,
}: PhotoProps) {
    const { address, alternativeText, focus, height, width } = photo;
    const hasShape = width !== undefined && height !== undefined;
    const fillsBox = boxShape !== undefined || !hasShape;
    return (
        <Image
            {...loadingOf(isFirst, isEarly, isHeld)}
            {...(fillsBox ? { fill: true } : { height, width })}
            alt={alternativeText}
            className={className}
            data-fills={fillsBox ? '' : undefined}
            sizes={sizesFor({
                boxShape,
                photoShape: hasShape ? width / height : undefined,
                sizes,
            })}
            src={`${address}?dpl=${ALWAYS_THE_SAME}`}
            style={{
                maxWidth: '100%',
                objectFit: fillsBox ? 'cover' : undefined,
                objectPosition: focus && `${focus.x}% ${focus.y}%`,
            }}
        />
    );
}
