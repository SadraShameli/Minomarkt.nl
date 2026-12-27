import {
    OpeningLayout,
    PageOpening,
    PhotoCollage,
} from '~/components/page/page-opening';
import { PanelTone } from '~/components/page/panels';
import type { TrailLink } from '~/components/page/trail';
import { Photo } from '~/components/photo/photo';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import type { OpeningWords } from '~/views/parts/opening-of';

const FIRST_SIZES =
    '(max-width: 50em) clamp(84px, 26vw, 150px), min(30vw - 38px, 393px)';
const OTHER_SIZES = 'min(15vw - 18px, 197px)';

export function MenuOpening({
    opening: { text, title },
    photos,
    trail,
}: {
    readonly opening: OpeningWords;
    readonly photos: readonly PhotoView[];
    readonly trail: readonly TrailLink[];
}) {
    return (
        <PageOpening
            layout={OpeningLayout.Collage}
            picture={
                photos.length > 0 && (
                    <PhotoCollage
                        photos={photos.map((photo, place) => (
                            <Photo
                                boxShape={1}
                                isFirst={place === 0}
                                key={photo.id}
                                photo={photo}
                                sizes={place === 0 ? FIRST_SIZES : OTHER_SIZES}
                            />
                        ))}
                    />
                )
            }
            text={text}
            title={title}
            tone={PanelTone.Dark}
            trail={trail}
        />
    );
}
