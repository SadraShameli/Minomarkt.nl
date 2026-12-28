import { beforeEach, expect, it, vi } from 'vitest';

import { fadePhotos } from '~/components/photo/fade-photos';

const animate = vi.fn();

function arrive({ isPainted = true, isStill = false } = {}): void {
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue(
        isPainted ? [performance.mark('painted')] : [],
    );
    vi.spyOn(performance, 'getEntriesByName').mockReturnValue([]);
    vi.stubGlobal('matchMedia', () => ({ matches: isStill }));
    const photo = document.createElement('img');
    photo.animate = animate;
    document.body.append(photo);
    photo.dispatchEvent(new Event('load'));
}

fadePhotos();

beforeEach(() => {
    animate.mockClear();
});

it('fades a photo that comes after the page', () => {
    arrive();
    expect(animate).toHaveBeenCalledOnce();
});

it.each([
    ['comes with the page', { isPainted: false }],
    ['may not move', { isStill: true }],
])('shows a photo at once that %s', (_, moment) => {
    arrive(moment);
    expect(animate).not.toHaveBeenCalled();
});
