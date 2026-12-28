import { localizedPath } from '@minomarkt/shared/locale-path';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';

import { routes } from '~/lib/routes';
import type { TextNode, TextView } from '~/server/content-view';

type NamedDish = Pick<Dish, 'address' | 'localAddress' | 'name'>;

const NUMBERED = 'ol';
const LIST = 'list';
const LIST_ITEM = 'listitem';
const LINKS: ReadonlySet<string> = new Set(['autolink', 'link']);
const SPACES = /\s+/gu;
const PATTERN_SIGN = /[.*+?^${}()|[\]\\]/g;

interface DishNames {
    readonly addresses: ReadonlyMap<string, string>;
    readonly pattern: RegExp;
}

function readNames(
    dishes: readonly NamedDish[],
    locale: Locale,
): DishNames | null {
    const addresses = new Map(
        dishes
            .map(
                (dish) =>
                    [
                        dish.name.replaceAll(SPACES, ' ').trim().toLowerCase(),
                        localizedPath(routes.dish(dish), locale),
                    ] as const,
            )
            .filter(([name]) => name.includes(' ')),
    );
    if (addresses.size === 0) {
        return null;
    }
    const names = [...addresses.keys()]
        .toSorted((one, other) => other.length - one.length)
        .map((name) => name.replaceAll(PATTERN_SIGN, String.raw`\$&`));
    return {
        addresses,
        pattern: new RegExp(
            String.raw`(?<![\p{L}\d])(${names.join('|')})(?![\p{L}\d])`,
            'giu',
        ),
    };
}

function splitText(
    node: TextNode & { readonly text: string },
    { addresses, pattern }: DishNames,
): TextNode[] {
    return node.text
        .split(pattern)
        .filter((words) => words !== '')
        .map((words) => {
            const part = { ...node, text: words };
            const url = addresses.get(words.toLowerCase());
            return url === undefined
                ? part
                : {
                      children: [part],
                      fields: { linkType: 'custom', newTab: false, url },
                      type: 'link',
                  };
        });
}

function linkIn(
    node: TextNode,
    names: DishNames,
    isInItem: boolean,
): TextNode[] {
    if (LINKS.has(node.type) || (node.type === LIST && node.tag === NUMBERED)) {
        return [node];
    }
    if (typeof node.text === 'string') {
        return isInItem
            ? splitText({ ...node, text: node.text }, names)
            : [node];
    }
    if (node.children === undefined) {
        return [node];
    }
    const isInside = isInItem || node.type === LIST_ITEM;
    return [
        {
            ...node,
            children: node.children.flatMap((child) =>
                linkIn(child, names, isInside),
            ),
        },
    ];
}

export function linkDishNames(
    text: TextView,
    dishes: readonly NamedDish[],
    locale: Locale,
): TextView {
    const names = readNames(dishes, locale);
    const [root = text.root] =
        names === null ? [] : linkIn(text.root, names, false);
    return { ...text, root };
}
