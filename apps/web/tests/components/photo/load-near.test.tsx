import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { loadNearPhotos } from '~/components/photo/load-near';

let tell: IntersectionObserverCallback = () => undefined;
const observe = vi.fn();
const unobserve = vi.fn();
let stop = new AbortController();

function addPhoto(marks: string): HTMLImageElement {
    const box = document.createElement('div');
    box.innerHTML = `<img alt="" data-far ${marks}>`;
    document.body.append(box);
    const photo = box.querySelector('img');
    if (!photo) {
        throw new Error('No photo was made');
    }
    return photo;
}

function comeNear({ parentElement }: HTMLImageElement): void {
    const entry = { isIntersecting: true, target: parentElement };
    tell(
        [entry] as unknown as IntersectionObserverEntry[],
        {} as IntersectionObserver,
    );
}

beforeEach(() => {
    stop = new AbortController();
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            disconnect = vi.fn();
            observe = observe;
            unobserve = unobserve;

            constructor(callback: IntersectionObserverCallback) {
                tell = callback;
            }
        },
    );
});

afterEach(() => {
    stop.abort();
    document.body.replaceChildren();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

it('lets a photo load once its box is near', () => {
    const photo = addPhoto('');
    loadNearPhotos(stop.signal);
    expect(observe).toHaveBeenCalledWith(photo.parentElement);
    expect(photo.dataset.near).toBeUndefined();
    comeNear(photo);
    expect(photo.dataset.near).toBe('');
    expect(unobserve).toHaveBeenCalledWith(photo.parentElement);
});

it('follows a photo that is added later', async () => {
    loadNearPhotos(stop.signal);
    const photo = addPhoto('');
    await vi.waitFor(() =>
        expect(observe).toHaveBeenCalledWith(photo.parentElement),
    );
});

it('waits for a photo that is held until it is wanted', async () => {
    const photo = addPhoto('data-held');
    loadNearPhotos(stop.signal);
    expect(observe).not.toHaveBeenCalled();
    photo.removeAttribute('data-held');
    await vi.waitFor(() =>
        expect(observe).toHaveBeenCalledWith(photo.parentElement),
    );
});
