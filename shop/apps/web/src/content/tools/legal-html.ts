import { randomUUID } from 'node:crypto';

import { wordsInText } from '~/content/words-in-text';
import type { TextNode } from '~/server/content-view';

interface Element {
    readonly attributes: Readonly<Record<string, string>>;
    readonly children: (Element | string)[];
    readonly tag: string;
}

interface LegalNode extends TextNode {
    readonly children?: LegalNode[];
    readonly version: number;
}

const BREAK = 'br';
const FOLD = 'details';
const FOLD_TITLE = 'summary';
const CONSENT_SWITCHES = 'consent-switches';
const CONSENT_ANCHOR = 'toestemming';

const BOLD = 1;
const ITALIC = 2;

const SIGNS: Readonly<Record<string, string>> = {
    '&amp;': '&',
    '&gt;': '>',
    '&lt;': '<',
    '&nbsp;': '\u00A0',
    '&quot;': '"',
};

const SHARED = { direction: null, format: '', indent: 0, version: 1 } as const;

function readable(text: string): string {
    return text.replaceAll(/&#?\w+;/g, (sign) => {
        const letter = SIGNS[sign];
        if (letter === undefined) {
            throw new Error(`The sign ${sign} is not known in a legal text.`);
        }
        return letter;
    });
}

function readElements(html: string): Element {
    const root: Element = { attributes: {}, children: [], tag: 'root' };
    const open = [root];
    const inside = () => open.at(-1) ?? root;
    let words = '';
    new HTMLRewriter()
        .on('*', {
            element(found) {
                const element: Element = {
                    attributes: Object.fromEntries(found.attributes),
                    children: [],
                    tag: found.tagName,
                };
                inside().children.push(element);
                if (element.tag !== BREAK) {
                    open.push(element);
                    found.onEndTag(() => {
                        open.pop();
                    });
                }
            },
        })
        .onDocument({
            text({ lastInTextNode, text }) {
                words += text;
                if (lastInTextNode) {
                    inside().children.push(readable(words));
                    words = '';
                }
            },
        })
        .transform(html);
    return root;
}

function plain({ children }: Element): string {
    return children
        .map((child) => (typeof child === 'string' ? child : plain(child)))
        .join('');
}

function refuse({ tag }: Element): never {
    throw new Error(`<${tag}> has no place in a legal text.`);
}

function wordsOf(element: Element): LegalNode {
    const slug = element.attributes['data-block'];
    return wordsInText.some((words) => words.slug === slug)
        ? {
              fields: { blockName: '', blockType: slug, id: randomUUID() },
              type: 'inlineBlock',
              version: 1,
          }
        : refuse(element);
}

function lineOf(children: Element['children'], format = 0): LegalNode[] {
    return children.flatMap((child): LegalNode[] => {
        if (typeof child === 'string') {
            const text = child.replaceAll(/\s*\n\s*/g, ' ');
            return text === ''
                ? []
                : [
                      {
                          detail: 0,
                          format,
                          mode: 'normal',
                          style: '',
                          text,
                          type: 'text',
                          version: 1,
                      },
                  ];
        }
        switch (child.tag) {
            case 'a': {
                return [
                    {
                        ...SHARED,
                        children: lineOf(child.children, format),
                        fields: {
                            linkType: 'custom',
                            newTab: false,
                            url: child.attributes.href ?? '',
                        },
                        type: 'link',
                        version: 3,
                    },
                ];
            }
            case BREAK: {
                return [{ type: 'linebreak', version: 1 }];
            }
            case 'span': {
                return [wordsOf(child)];
            }
            case 'em': {
                return lineOf(child.children, format | ITALIC);
            }
            case 'strong': {
                return lineOf(child.children, format | BOLD);
            }
            default: {
                return refuse(child);
            }
        }
    });
}

function elementsIn({ children, tag }: Element): Element[] {
    return children.filter((child) => {
        if (typeof child === 'string' && child.trim() !== '') {
            throw new Error(`Loose words in <${tag}>: ${child.trim()}`);
        }
        return typeof child !== 'string';
    }) as Element[];
}

function block(blockType: string, values: object = {}): LegalNode {
    return {
        fields: { blockName: '', blockType, id: randomUUID(), ...values },
        format: '',
        type: 'block',
        version: 2,
    };
}

function listOf(list: Element): LegalNode {
    return {
        ...SHARED,
        children: elementsIn(list).map((item, index) => ({
            ...SHARED,
            children: lineOf(item.children),
            type: 'listitem',
            value: index + 1,
        })),
        listType: 'bullet',
        start: 1,
        tag: 'ul',
        type: 'list',
    };
}

function foldOf(fold: Element) {
    const [title, ...rest] = elementsIn(fold);
    if (title?.tag !== FOLD_TITLE) {
        throw new Error('A fold in a legal text needs its <summary> first.');
    }
    return {
        answer: textFrom(rest),
        id: randomUUID(),
        question: plain(title).trim(),
    };
}

function nodeOf(element: Element): LegalNode {
    switch (element.tag) {
        case 'div': {
            const slug = element.attributes['data-block'];
            return slug === undefined
                ? refuse(element)
                : block(
                      slug,
                      slug === CONSENT_SWITCHES
                          ? { anchor: CONSENT_ANCHOR }
                          : {},
                  );
        }
        case 'h2':
        case 'h3': {
            return {
                ...SHARED,
                children: lineOf(element.children),
                tag: element.tag,
                type: 'heading',
            };
        }
        case 'p': {
            return {
                ...SHARED,
                children: lineOf(element.children),
                textFormat: 0,
                type: 'paragraph',
            };
        }
        case 'ul': {
            return listOf(element);
        }
        default: {
            return refuse(element);
        }
    }
}

function textFrom(elements: readonly Element[]) {
    const children: LegalNode[] = [];
    let folds: ReturnType<typeof foldOf>[] = [];
    const closeFolds = () => {
        if (folds.length > 0) {
            children.push(
                block('accordion', { items: folds, useQuestions: false }),
            );
            folds = [];
        }
    };
    for (const element of elements) {
        if (element.tag === FOLD) {
            folds.push(foldOf(element));
        } else {
            closeFolds();
            children.push(nodeOf(element));
        }
    }
    closeFolds();
    return { root: { ...SHARED, children, type: 'root' } };
}

export function textFromLegalHtml(html: string) {
    return textFrom(elementsIn(readElements(html)));
}
