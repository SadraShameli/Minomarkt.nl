import { Photo } from '~/components/photo/photo';
import type { PhotoView } from '~/content/utilities/photo-from-media';

const SIZES = '(max-width: 50em) calc(100vw - 40px), min(47vw, 640px)';

export function OpeningPhoto({
    className,
    photo,
    title,
}: {
    readonly className?: string;
    readonly photo: PhotoView;
    readonly title: string;
}) {
    return (
        <Photo
            boxShape={1}
            className={className}
            isFirst
            photo={{
                ...photo,
                alternativeText: photo.alternativeText || title,
            }}
            sizes={SIZES}
        />
    );
}
