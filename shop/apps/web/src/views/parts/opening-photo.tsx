import { Photo } from '~/components/photo/photo';
import type { PhotoView } from '~/server/photo';

const SIZES = '(max-width: 50em) calc(100vw - 40px), min(47vw, 640px)';

export function OpeningPhoto({
    photo,
    title,
}: {
    readonly photo: PhotoView;
    readonly title: string;
}) {
    return (
        <Photo
            boxShape={1}
            isFirst
            photo={{
                ...photo,
                alternativeText: photo.alternativeText || title,
            }}
            sizes={SIZES}
        />
    );
}
