import {
    LANGUAGES,
    type Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LanguageLinks } from '~/components/frame/language-links';
import { LanguagePicker } from '~/components/frame/language-picker';
import { OpeningStatus } from '~/components/page/opening-status';
import { ConsentOpener } from '~/features/consent/notice/opener';
import { messagesIn } from '~/lib/i18n/messages';

const { switchLanguage } = vi.hoisted(() => ({ switchLanguage: vi.fn() }));

vi.mock('next/navigation', () => ({ usePathname: () => '/pakketten/' }));
vi.mock('~/lib/i18n/switch-language', () => ({ switchLanguage }));

function linkTo(locale: Locale): HTMLElement {
    return screen.getByRole('link', { name: LANGUAGES[locale].name });
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe('the links to other languages', () => {
    it('open the same page, also without scripts', () => {
        render(withMessages('nl', <LanguageLinks />));
        for (const locale of LOCALES) {
            expect(linkTo(locale).getAttribute('href')).toBe(
                `/${locale}/pakketten/`,
            );
            expect(linkTo(locale).getAttribute('lang')).toBe(locale);
        }
        expect(linkTo('nl').getAttribute('aria-current')).toBe('true');
        expect(linkTo('en').hasAttribute('aria-current')).toBe(false);
    });

    it('keep the filters of the page with scripts', () => {
        render(withMessages('de', <LanguageLinks />));
        fireEvent.click(linkTo('tr'));
        expect(switchLanguage).toHaveBeenCalledExactlyOnceWith(
            'de',
            'tr',
            expect.any(URL),
        );
    });

    it('leave a new tab to the browser', () => {
        render(withMessages('nl', <LanguageLinks />));
        fireEvent.click(linkTo('tr'), { metaKey: true });
        expect(switchLanguage).not.toHaveBeenCalled();
    });
});

describe('the language menu in the header', () => {
    const list = () => screen.getByRole('list', { hidden: true });

    function toggle(newState: 'closed' | 'open'): void {
        const event = new Event('beforetoggle');
        fireEvent(list(), Object.assign(event, { newState }));
    }

    it('marks the present language and says if it is open', () => {
        render(withMessages('ar', <LanguagePicker />));
        const button = screen.getByRole('button');
        expect(button.getAttribute('popovertarget')).toBe(list().id);
        expect(button.getAttribute('aria-expanded')).toBe('false');
        toggle('open');
        expect(button.getAttribute('aria-expanded')).toBe('true');
        toggle('closed');
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(linkTo('ar').getAttribute('aria-current')).toBe('true');
        expect(linkTo('nl').hasAttribute('aria-current')).toBe(false);
    });

    it.each(['nl', 'tr'] as const)('closes after choosing %s', (option) => {
        render(withMessages('nl', <LanguagePicker />));
        const hidePopover = vi.fn();
        Object.assign(list(), { hidePopover });
        fireEvent.click(linkTo(option));
        expect(hidePopover).toHaveBeenCalledOnce();
        expect(switchLanguage).toHaveBeenCalledExactlyOnceWith(
            'nl',
            option,
            expect.any(URL),
        );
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
        expect(screen.getByRole('button', { name: current })).toBeDefined();
        expect(
            screen.getByRole('button', { name: consent.open }),
        ).toBeDefined();
        expect(document.body.textContent).toContain(`${opening.pickup}:`);
    });
});
