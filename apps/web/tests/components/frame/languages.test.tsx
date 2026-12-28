import { explicitLocalePath } from '@minomarkt/shared/locale-path';
import {
    LANGUAGES,
    type Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LanguagePicker } from '~/components/frame/language-picker';
import { OpeningStatus } from '~/components/page/opening-status';
import { ConsentOpener } from '~/features/consent/notice/opener';
import { messagesIn } from '~/lib/i18n/messages';

const { page, pageInLanguage, switchLanguage } = vi.hoisted(() => ({
    page: { pathname: '/pakketten/' },
    pageInLanguage: vi.fn(() => '/de/gericht/pommes/?a=1'),
    switchLanguage: vi.fn(),
}));

vi.mock('next/navigation', () => ({ usePathname: () => page.pathname }));
vi.mock('~/lib/i18n/switch-language', () => ({
    pageInLanguage,
    switchLanguage,
}));

function linkTo(locale: Locale): HTMLElement {
    return screen.getByRole('link', {
        hidden: true,
        name: LANGUAGES[locale].name,
    });
}

const hidePopover = vi.fn();

beforeEach(() => {
    vi.clearAllMocks();
    page.pathname = '/pakketten/';
    Object.assign(HTMLElement.prototype, { hidePopover });
});

describe('the languages in the menu', () => {
    it('open the same page, also without scripts', () => {
        render(withMessages('nl', <LanguagePicker />));
        for (const locale of LOCALES) {
            expect(linkTo(locale).getAttribute('href')).toBe(
                explicitLocalePath('/pakketten/', locale),
            );
            expect(linkTo(locale).getAttribute('lang')).toBe(locale);
        }
        expect(linkTo('nl').getAttribute('aria-current')).toBe('true');
        expect(linkTo('en').hasAttribute('aria-current')).toBe(false);
    });

    it('keep the filters of the page with scripts', () => {
        render(withMessages('de', <LanguagePicker />));
        fireEvent.click(linkTo('tr'));
        expect(switchLanguage).toHaveBeenCalledExactlyOnceWith(
            expect.any(URL),
            'tr',
        );
    });

    it('know the word of a dish as soon as they are reached', () => {
        page.pathname = '/gerecht/patat/';
        render(withMessages('nl', <LanguagePicker />));
        expect(linkTo('de').getAttribute('href')).toBe('/de');
        fireEvent.pointerEnter(linkTo('de'));
        expect(linkTo('de').getAttribute('href')).toBe(
            '/de/gericht/pommes/?a=1',
        );
    });

    it('leave a new tab to the browser', () => {
        render(withMessages('nl', <LanguagePicker />));
        fireEvent.click(linkTo('tr'), { metaKey: true });
        expect(switchLanguage).not.toHaveBeenCalled();
    });
});

describe('the language menu', () => {
    const list = () => screen.getByRole('list', { hidden: true });

    it('opens the list with the button of the browser', () => {
        render(withMessages('ar', <LanguagePicker />));
        expect(screen.getByRole('button').getAttribute('popovertarget')).toBe(
            list().id,
        );
        expect(linkTo('ar').getAttribute('aria-current')).toBe('true');
        expect(linkTo('nl').hasAttribute('aria-current')).toBe(false);
    });

    it('closes after choosing another language', () => {
        render(withMessages('nl', <LanguagePicker />));
        fireEvent.click(linkTo('tr'));
        expect(hidePopover).toHaveBeenCalledOnce();
        expect(switchLanguage).toHaveBeenCalledOnce();
    });

    it('stays on the page for the language that is on already', () => {
        render(withMessages('nl', <LanguagePicker />));
        fireEvent.click(linkTo('nl'));
        expect(hidePopover).toHaveBeenCalledOnce();
        expect(switchLanguage).not.toHaveBeenCalled();
    });
});

describe('the parts around a page', () => {
    it.each(LOCALES)('are written in %s', (locale) => {
        const { consent, frame, opening } = messagesIn(locale);
        render(
            withMessages(
                locale,
                <>
                    <LanguagePicker />
                    <ConsentOpener />
                    <OpeningStatus
                        days={[
                            {
                                closed: true,
                                closes: null,
                                opens: null,
                                weekday: 'monday',
                            },
                        ]}
                        now="2027-01-11T12:00:00.000Z"
                    />
                </>,
            ),
        );
        const current = frame.language.current.replace(
            '{language}',
            LANGUAGES[locale].name,
        );
        expect(
            screen.getByRole('button', { name: `${locale} ${current}` }),
        ).toBeDefined();
        expect(
            screen.getByRole('button', { name: consent.open }),
        ).toBeDefined();
        expect(document.body.textContent).toContain(`${opening.pickup}:`);
    });
});
