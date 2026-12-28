import { fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    closeListFromOutside,
    isListOpen,
    turnList,
} from '~/components/frame/open-list';

const HAS = Reflect.has;

function place(tag: string): HTMLElement {
    const element = document.createElement(tag);
    document.body.append(element);
    return element;
}

beforeEach(() => {
    vi.spyOn(Reflect, 'has').mockImplementation((target, name) =>
        name === 'popover' ? false : HAS(target, name),
    );
});

afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

describe('a list in a browser without popovers', () => {
    it('opens and closes with its button', () => {
        const list = place('ul');
        turnList(list);
        expect(isListOpen(list)).toBe(true);
        turnList(list);
        expect(isListOpen(list)).toBe(false);
    });

    it('closes at a press beside it, and with Escape', () => {
        const button = place('button');
        const list = place('ul');
        const beside = place('p');
        const stop = closeListFromOutside(button, list);
        turnList(list);
        fireEvent.pointerDown(list);
        expect(isListOpen(list)).toBe(true);
        fireEvent.pointerDown(beside);
        expect(isListOpen(list)).toBe(false);
        turnList(list);
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(isListOpen(list)).toBe(false);
        expect(document.activeElement).toBe(button);
        stop();
    });
});
