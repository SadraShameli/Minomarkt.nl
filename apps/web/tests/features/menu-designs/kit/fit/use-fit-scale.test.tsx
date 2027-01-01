import { fireEvent, render } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Sheet } from '~/features/menu-designs/kit/sheet';

const fonts = Object.assign(new EventTarget(), { status: 'loading' });

function pretendSizes(isFull: (element: Element) => boolean): void {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(100);
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(
        function height(this: Element) {
            return isFull(this) ? 200 : 100;
        },
    );
}

function sheetOf(container: HTMLElement): HTMLElement {
    return container.firstElementChild as HTMLElement;
}

beforeEach(() => {
    fonts.status = 'loading';
    Object.defineProperty(document, 'fonts', {
        configurable: true,
        value: fonts,
    });
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
        new DOMRect(),
    ] as unknown as DOMRectList);
});

afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(document, 'fonts');
});

describe('a sheet that fits its letters', () => {
    it('gives columns one shared size and a box its own', () => {
        pretendSizes(
            (element) =>
                element instanceof HTMLElement &&
                element.dataset.fitOwn !== undefined,
        );
        const { container, getByTestId } = render(
            <Sheet>
                <div data-fit-column />
                <div data-fit-own data-testid="box" />
            </Sheet>,
        );
        expect(sheetOf(container).style.getPropertyValue('--kit-fit')).toBe(
            '1',
        );
        expect(getByTestId('box').style.getPropertyValue('--kit-fit')).toBe(
            '0.4',
        );
    });

    it('makes letters smaller than usual only when nothing else helps', () => {
        pretendSizes(
            (element) =>
                element instanceof HTMLElement &&
                element.dataset.fitOwn !== undefined &&
                !element.style
                    .getPropertyValue('--kit-letter-fit')
                    .startsWith('0'),
        );
        const { getByTestId } = render(
            <Sheet>
                <div data-fit-own data-testid="full" />
            </Sheet>,
        );
        const { style } = getByTestId('full');
        expect(style.getPropertyValue('--kit-fit')).toBe('0.4');
        expect(Number(style.getPropertyValue('--kit-letter-fit'))).toBeLessThan(
            1,
        );
    });

    it('says that it is ready once the fonts are there', () => {
        pretendSizes(() => false);
        const { container } = render(<Sheet>Pizza</Sheet>);
        const sheet = sheetOf(container);
        expect(sheet.dataset.fitReady).toBeUndefined();

        fonts.status = 'loaded';
        fonts.dispatchEvent(new Event('loadingdone'));
        expect(sheet.dataset.fitReady).toBeDefined();
    });

    it('fits again for a photo only when its box becomes another size', () => {
        pretendSizes(() => false);
        fonts.status = 'loaded';
        const isComplete = vi
            .spyOn(HTMLImageElement.prototype, 'complete', 'get')
            .mockReturnValue(false);
        const { container, getByAltText } = render(
            <Sheet>{createElement('img', { alt: 'Pizza' })}</Sheet>,
        );
        const sheet = sheetOf(container);
        const fit = vi.spyOn(sheet.style, 'setProperty');
        fireEvent.load(getByAltText('Pizza'));
        expect(fit).not.toHaveBeenCalled();
        expect(sheet.dataset.fitReady).toBeUndefined();

        isComplete.mockReturnValue(true);
        fireEvent.load(getByAltText('Pizza'));
        expect(fit).not.toHaveBeenCalled();
        expect(sheet.dataset.fitReady).toBeDefined();

        vi.spyOn(getByAltText('Pizza'), 'offsetWidth', 'get').mockReturnValue(
            40,
        );
        fireEvent.load(getByAltText('Pizza'));
        expect(fit).toHaveBeenCalled();
    });

    it('stops listening when it goes', () => {
        pretendSizes(() => false);
        const { container, unmount } = render(<Sheet>Pizza</Sheet>);
        const sheet = sheetOf(container);
        unmount();
        fonts.status = 'loaded';
        fonts.dispatchEvent(new Event('loadingdone'));
        expect(sheet.dataset.fitReady).toBeUndefined();
    });
});
