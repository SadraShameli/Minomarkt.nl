import Image from 'next/image';

import type { PhotoView } from '~/content/utilities/photo-from-media';

import { sizesFor } from './sizes';

interface PhotoProps {
    readonly boxShape?: number;
    readonly className?: string | undefined;
    readonly isEarly?: boolean | undefined;
    readonly isFirst?: boolean | undefined;
    readonly photo: PhotoView;
    readonly sizes: string;
}

const FIRST_OF_PAGE = { fetchPriority: 'high', loading: 'eager' } as const;
const WITH_THE_PAGE = { loading: 'eager' } as const;
const COMES_NEAR = { loading: 'lazy' } as const;

function loadingOf(isFirst: boolean, isEarly: boolean) {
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
    photo,
    sizes,
}: PhotoProps) {
    const { address, alternativeText, focus, height, width } = photo;
    const hasShape = width !== undefined && height !== undefined;
    const fillsBox = boxShape !== undefined || !hasShape;
    return (
        <Image
            {...loadingOf(isFirst, isEarly)}
            {...(fillsBox ? { fill: true } : { height, width })}
            alt={alternativeText}
            className={className}
            data-fills={fillsBox ? '' : undefined}
            sizes={sizesFor({
                boxShape,
                isLazy: !isFirst && !isEarly,
                photoShape: hasShape ? width / height : undefined,
                sizes,
            })}
            src={address}
            style={{
                maxWidth: '100%',
                objectFit: fillsBox ? 'cover' : undefined,
                objectPosition: focus && `${focus.x}% ${focus.y}%`,
            }}
        />
    );
}
