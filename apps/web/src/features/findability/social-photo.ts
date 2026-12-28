import type { PhotoView } from '~/content/utilities/photo-from-media';

const WIDTH = 1200;
const QUALITY = 75;
const DRAWING = /\.svg$/i;

export interface SocialPhoto {
    readonly alt: string;
    readonly height?: number;
    readonly url: string;
    readonly width?: number;
}

function sizeOf({ height, width }: PhotoView) {
    if (height === undefined || width === undefined) {
        return {};
    }
    const scale = Math.min(1, WIDTH / width);
    return {
        height: Math.round(height * scale),
        width: Math.round(width * scale),
    };
}

export function socialPhoto(
    photos: readonly (PhotoView | null)[],
    siteAddress: string,
    title: string,
): SocialPhoto | null {
    const photo = photos.find(
        (one) => one !== null && !DRAWING.test(one.address),
    );
    if (!photo) {
        return null;
    }
    const place = new URL('/_next/image', siteAddress);
    place.search = new URLSearchParams({
        url: photo.address,
        w: String(WIDTH),
        q: String(QUALITY),
    }).toString();
    return {
        alt: photo.alternativeText || title,
        ...sizeOf(photo),
        url: place.href,
    };
}
