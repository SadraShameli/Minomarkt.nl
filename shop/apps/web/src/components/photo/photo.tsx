import Image from 'next/image';

import type { PhotoView } from '~/server/photo';

import { sizesFor } from './sizes';

interface PhotoProps {
    readonly boxShape?: number;
    readonly className?: string;
    readonly isFirst?: boolean;
    readonly photo: PhotoView;
    readonly sizes: string;
}

const FIRST_OF_PAGE = { fetchPriority: 'high', loading: 'eager' } as const;
const COMES_NEAR = { loading: 'lazy' } as const;

export function Photo({
    boxShape,
    className,
    isFirst = false,
    photo,
    sizes,
}: PhotoProps) {
    const { address, alternativeText, focus, height, width } = photo;
    const hasShape = width !== undefined && height !== undefined;
    const fillsBox = boxShape !== undefined || !hasShape;
    return (
        <Image
            {...(isFirst ? FIRST_OF_PAGE : COMES_NEAR)}
            {...(fillsBox ? { fill: true } : { height, width })}
            alt={alternativeText}
            className={className}
            sizes={sizesFor({
                boxShape,
                isLazy: !isFirst,
                photoShape: hasShape ? width / height : undefined,
                sizes,
            })}
            src={address}
            style={{
                objectFit: fillsBox ? 'cover' : undefined,
                objectPosition: focus && `${focus.x}% ${focus.y}%`,
            }}
        />
    );
}
