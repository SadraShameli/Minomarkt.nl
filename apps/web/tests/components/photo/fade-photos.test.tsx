import { beforeEach, expect, it, vi } from 'vitest';

import { fadePhotos } from '~/components/photo/fade-photos';

const animate = vi.fn();

interface Arrival {
    readonly isPainted?: boolean;
    readonly isStill?: boolean;
    readonly preview?: string;
}

function arrive({
    isPainted = true,
    isStill = false,
    preview = '',
}: Arrival = {}): HTMLImageElement {
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue(
        isPainted ? [performance.mark('painted')] : [],
    );
    vi.spyOn(performance, 'getEntriesByName').mockReturnValue([]);
    vi.stubGlobal('matchMedia', () => ({ matches: isStill }));
    const photo = document.createElement('img');
    photo.style.backgroundImage = preview;
    photo.animate = animate;
    document.body.append(photo);
    photo.dispatchEvent(new Event('load'));
    return photo;
}

fadePhotos();

beforeEach(() => {
    animate.mockClear();
});

it('fades a photo that comes after the page', () => {
    arrive();
    expect(animate).toHaveBeenCalledExactlyOnceWith(
        { opacity: [0, 1] },
        expect.anything(),
    );
});

it('sharpens a photo that has a blurred preview, so nothing is empty between them', () => {
    arrive({ preview: 'url("data:image/png;base64,AAAA")' });
    expect(animate).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ filter: ['blur(24px)', 'blur(0)'] }),
        expect.anything(),
    );
});

it('does not fade a photo again that loads in another size', () => {
    arrive().dispatchEvent(new Event('load'));
    expect(animate).toHaveBeenCalledOnce();
});

it.each([
    ['comes with the page', { isPainted: false }],
    ['may not move', { isStill: true }],
])('shows a photo at once that %s', (_, arrival) => {
    arrive(arrival);
    expect(animate).not.toHaveBeenCalled();
});
