import { type Locale, LOCALES } from '@minomarkt/shared/values/locale';

const BRACE = /[{}]/g;
const ARGUMENT = /\{\s*(\w+)\s*(?:,\s*(\w+))?/y;
const FORM_NAME = /(=\d+|\w+)\s*$/;
const TAG = /<\/?(\w+)\s*\/?>/g;
const PLURAL = 'plural';

interface Argument {
    readonly forms: string[];
    readonly name: string;
    readonly type: string;
}

export interface MessageFault {
    readonly fault: string;
    readonly key: string;
    readonly locale: Locale;
}

export function flatTexts(source: object, prefix = ''): [string, string][] {
    return Object.entries(source).flatMap(([key, value]: [string, unknown]) => {
        const path = prefix === '' ? key : `${prefix}.${key}`;
        if (typeof value === 'string') {
            return [[path, value]];
        }
        if (typeof value === 'object' && value !== null) {
            return flatTexts(value, path);
        }
        throw new TypeError(`${path} is neither a text nor a group`);
    });
}

export function argumentsOf(text: string): Argument[] {
    const found: Argument[] = [];
    const open: Argument[] = [];
    let depth = 0;
    for (const { 0: brace, index } of text.matchAll(BRACE)) {
        if (brace === '}') {
            depth -= 1;
            if (depth % 2 === 0) {
                open.pop();
            }
            continue;
        }
        if (depth % 2 === 0) {
            ARGUMENT.lastIndex = index;
            const [, name = '', type = ''] = ARGUMENT.exec(text) ?? [];
            const argument = { forms: [], name, type };
            found.push(argument);
            open.push(argument);
        } else {
            const form = FORM_NAME.exec(text.slice(0, index))?.[1] ?? '';
            open.at(-1)?.forms.push(form);
        }
        depth += 1;
    }
    return found;
}

function shapeOf(text: string): string {
    const names = argumentsOf(text).map(({ name, type }) => `${name}:${type}`);
    const tags = [...text.matchAll(TAG)].map(([, name = '']) => `<${name}>`);
    return [...new Set([...names, ...tags])].toSorted().join(' ');
}

function pluralFault(text: string, locale: Locale): string | null {
    if (text.includes('#')) {
        return 'has # instead of the name of the number';
    }
    const { pluralCategories } = new Intl.PluralRules(locale).resolvedOptions();
    const missing = argumentsOf(text)
        .filter(({ type }) => type === PLURAL)
        .flatMap(({ forms }) =>
            pluralCategories.filter((form) => !forms.includes(form)),
        );
    return missing.length === 0 ? null : `has no form ${missing.join(', ')}`;
}

function faultOf(
    source: string,
    text: string | undefined,
    locale: Locale,
): string | null {
    if (text === undefined || text.trim() === '') {
        return 'is missing';
    }
    return shapeOf(source) === shapeOf(text)
        ? pluralFault(text, locale)
        : 'has other names or tags than in Dutch';
}

export function messageFaults(
    source: object,
    textsOf: (locale: Locale) => object,
): MessageFault[] {
    const dutch = new Map(flatTexts(source));
    return LOCALES.flatMap((locale) => {
        const texts = new Map(flatTexts(textsOf(locale)));
        const extra = [...texts.keys()].filter((key) => !dutch.has(key));
        return [
            ...[...dutch].flatMap(([key, text]) => {
                const fault = faultOf(text, texts.get(key), locale);
                return fault === null ? [] : [{ fault, key, locale }];
            }),
            ...extra.map((key) => ({ fault: 'is not in Dutch', key, locale })),
        ];
    });
}
