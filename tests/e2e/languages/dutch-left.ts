import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import {
    FORMER_NAMES,
    SHOP_NAME,
    STORE_NAME,
} from '@minomarkt/shared/shop-name';
import type { Page } from '@playwright/test';

const FEWEST_WORDS = 2;
const OF_ANOTHER_TEST = 'Verzonnen ';
const WORD = /\p{L}{3,}/gu;
const ATTRIBUTES = ['alt', 'aria-label', 'placeholder', 'title'];
const KEPT = 'address, code, noscript, script, style, [lang]:not(html)';

const NAMES = [
    SHOP_NAME,
    STORE_NAME,
    ...FORMER_NAMES,
    'Apple Maps',
    'Döner Kebab',
    'Mondial Relay',
    'Mino Punten',
    'Google Analytics',
    'Google Ireland Limited',
    'Google Maps',
    'Google Tag Manager',
    'iDEAL | Wero',
    'De Mare',
    'Mollie',
    'Tri-fold A4',
    'patat oorlog',
    'patat speciaal',
    'Sentry',
    'Thuisbezorgd',
] as const;

function namesInMenu({ categories, dishes, packages, terms }: Menu): string[] {
    return [
        ...categories.map(({ name }) => name),
        ...packages.map(({ name }) => name),
        ...terms.map(({ name }) => name),
        ...dishes.flatMap(({ choiceGroups, name }) => [
            name,
            ...choiceGroups.flatMap(({ choices }) =>
                choices.map(({ label }) => label),
            ),
        ]),
    ];
}

export function namesThatStay(
    dutch: Menu,
    translated: Menu,
    { company: { address, email, legalName } }: SiteSettings,
    people: readonly string[],
): readonly string[] {
    const other = new Set(namesInMenu(translated));
    return [
        ...NAMES,
        ...people,
        ...namesInMenu(dutch).filter((name) => other.has(name)),
        address.locality,
        address.street,
        address.city,
        email,
        legalName,
    ]
        .filter((name) => name !== '')
        .toSorted((one, next) => next.length - one.length);
}

export function readTexts(page: Page): Promise<string[]> {
    return page.evaluate(
        ({ attributes, kept }) => {
            const texts = [
                document.title,
                document
                    .querySelector('meta[name=description]')
                    ?.getAttribute('content') ?? '',
            ];
            const walker = document.createTreeWalker(
                document.body,
                NodeFilter.SHOW_TEXT,
            );
            while (walker.nextNode()) {
                const { parentElement, textContent } = walker.currentNode;
                if (parentElement?.closest(kept) === null) {
                    texts.push(textContent ?? '');
                }
            }
            for (const name of attributes) {
                for (const part of document.querySelectorAll(`[${name}]`)) {
                    if (part.closest(kept) === null) {
                        texts.push(part.getAttribute(name) ?? '');
                    }
                }
            }
            return texts.map((text) => text.replaceAll(/\s+/g, ' ').trim());
        },
        { attributes: ATTRIBUTES, kept: KEPT },
    );
}

export function dutchLeft(
    dutch: readonly string[],
    shown: readonly string[],
    names: readonly string[],
): string[] {
    const inDutch = new Set(dutch);
    return [...new Set(shown)].filter((text) => {
        const isKept =
            !text.includes(' ') ||
            text.startsWith(OF_ANOTHER_TEST) ||
            names.some((name) => name.includes(text));
        if (isKept) {
            return false;
        }
        const rest = names.reduce(
            (left, name) => left.replaceAll(name, ' '),
            text,
        );
        return (
            inDutch.has(text) && (rest.match(WORD) ?? []).length >= FEWEST_WORDS
        );
    });
}
