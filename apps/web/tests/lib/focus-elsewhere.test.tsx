import { afterEach, describe, expect, it } from 'vitest';

import { isFocusElsewhere } from '~/lib/focus-elsewhere';

function focusIn(html: string): void {
    document.body.innerHTML = html;
    document.querySelector<HTMLElement>('button')?.focus();
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('the focus while a window closes', () => {
    it.each([
        ['nowhere', '<p>Menu</p>'],
        [
            'in the window',
            '<div role="dialog" data-closed><button>Bestellen</button></div>',
        ],
        [
            'in the question',
            '<div role="alertdialog" data-closed><button>Ja</button></div>',
        ],
    ])('may go back when it is still %s', (_name, html) => {
        focusIn(html);
        expect(isFocusElsewhere()).toBe(false);
    });

    it.each([
        ['on the page', '<button>Zoeken</button>'],
        ['in a folded part', '<div data-closed><button>Meer</button></div>'],
        [
            'in the next window',
            '<div role="dialog" data-open><button>Sluiten</button></div>',
        ],
    ])('stays when somebody is already %s', (_name, html) => {
        focusIn(html);
        expect(isFocusElsewhere()).toBe(true);
    });
});
