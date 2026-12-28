import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { isShown, isVisible } from '~/lib/is-shown';
import { urlOf } from '~/lib/url-of';

function elementWith(boxes: number): HTMLElement {
    const element = document.createElement('p');
    vi.spyOn(element, 'getClientRects').mockReturnValue(
        Array.from({ length: boxes }) as unknown as DOMRectList,
    );
    document.body.append(element);
    return element;
}

afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

describe('in a browser that cannot check visibility itself', () => {
    const own = Object.getOwnPropertyDescriptor(
        Element.prototype,
        'checkVisibility',
    );

    beforeAll(() => {
        Reflect.deleteProperty(Element.prototype, 'checkVisibility');
    });

    afterAll(() => {
        if (own) {
            Object.defineProperty(Element.prototype, 'checkVisibility', own);
        }
    });

    it('an element with a box is shown', () => {
        expect(isShown(elementWith(1))).toBe(true);
        expect(isShown(elementWith(0))).toBe(false);
    });

    it('a hidden element has a box and is not visible', () => {
        const element = elementWith(1);
        expect(isVisible(element)).toBe(true);
        element.style.visibility = 'hidden';
        expect(isVisible(element)).toBe(false);
    });
});

it.each([
    ['https://shop.example.test/a', undefined, '/a'],
    ['/b', 'https://shop.example.test', '/b'],
    ['geen adres', undefined, undefined],
])('reads %s', (address, base, path) => {
    expect(urlOf(address, base)?.pathname).toBe(path);
});
