import { dateText } from '@minomarkt/shared/format';
import type { Locale } from '@minomarkt/shared/values/locale';
import * as z from 'zod';

import { CLOUDFLARE_WORDS } from './cloudflare-words';

const POLICY = 'https://www.cloudflare.com/privacypolicy/';
const TURNSTILE_POLICY =
    'https://www.cloudflare.com/turnstile-privacy-policy/';
const COMPANY = 'Cloudflare';
const NEXT_TO = 'Backblaze';
const BOLD = 1;
const WRITTEN_DATE = /\d{1,2}\.? \p{L}+ \d{4}/u;

export const PrivacyOutcome = {
    Added: 'added',
    Present: 'present',
    NoSection: 'no-section',
} as const;

interface TextNode {
    readonly children?: TextNode[] | undefined;
    readonly text?: string | undefined;
    readonly type: string;
    readonly [key: string]: unknown;
}

const TextNode: z.ZodType<TextNode> = z.looseObject({
    get children() {
        return z.array(TextNode).optional();
    },
    text: z.string().optional(),
    type: z.string(),
});

const Document = z.looseObject({
    root: z.looseObject({ children: z.array(TextNode), type: z.string() }),
});

export type PrivacyChange =
    | {
          readonly document: z.infer<typeof Document>;
          readonly hasDate: boolean;
          readonly outcome: typeof PrivacyOutcome.Added;
      }
    | {
          readonly outcome:
              | typeof PrivacyOutcome.NoSection
              | typeof PrivacyOutcome.Present;
      };

function wordsOf({ children = [], text = '' }: TextNode): string {
    return `${text}${children.map(wordsOf).join('')}`;
}

function namesItem(name: string) {
    return (item: TextNode) => wordsOf(item).trimStart().startsWith(name);
}

function hasItemOf(nodes: readonly TextNode[], name: string): boolean {
    return nodes.some(
        (node) =>
            (node.type === 'listitem' && namesItem(name)(node)) ||
            hasItemOf(node.children ?? [], name),
    );
}

function text(words: string, format = 0): TextNode {
    return {
        detail: 0,
        format,
        mode: 'normal',
        style: '',
        text: words,
        type: 'text',
        version: 1,
    };
}

function link(url: string, words: string): TextNode {
    return {
        children: [text(words)],
        direction: null,
        fields: { linkType: 'custom', newTab: false, url },
        format: '',
        indent: 0,
        type: 'link',
        version: 3,
    };
}

function itemIn(locale: Locale): TextNode {
    const { beforePolicy, beforeTurnstile, end, policy } =
        CLOUDFLARE_WORDS[locale];
    return {
        children: [
            text(COMPANY, BOLD),
            text(beforeTurnstile),
            link(TURNSTILE_POLICY, 'Cloudflare Turnstile'),
            text(beforePolicy),
            link(POLICY, policy),
            text(end),
        ],
        direction: null,
        format: '',
        indent: 0,
        type: 'listitem',
        value: 1,
        version: 1,
    };
}

function dated(node: TextNode, today: string): TextNode {
    return {
        ...node,
        ...(node.text !== undefined && {
            text: node.text.replace(WRITTEN_DATE, today),
        }),
        ...(node.children && {
            children: node.children.map((child) => dated(child, today)),
        }),
    };
}

export function addCloudflare(
    stored: unknown,
    locale: Locale,
    now: Date,
): PrivacyChange {
    const parsed = Document.safeParse(stored);
    if (!parsed.success) {
        return { outcome: PrivacyOutcome.NoSection };
    }
    const { root } = parsed.data;
    if (hasItemOf(root.children, COMPANY)) {
        return { outcome: PrivacyOutcome.Present };
    }
    const at = root.children.findIndex(
        ({ children, type }) =>
            type === 'list' && children?.some(namesItem(NEXT_TO)),
    );
    const list = root.children[at];
    if (list?.children === undefined) {
        return { outcome: PrivacyOutcome.NoSection };
    }
    const items = list.children.toSpliced(
        list.children.findIndex(namesItem(NEXT_TO)),
        0,
        itemIn(locale),
    );
    const [first] = root.children;
    const hasDate = first !== undefined && WRITTEN_DATE.test(wordsOf(first));
    const children = root.children.with(at, {
        ...list,
        children: items.map((item, index) => ({ ...item, value: index + 1 })),
    });
    if (first && hasDate) {
        children[0] = dated(first, dateText(now, locale));
    }
    return {
        document: { ...parsed.data, root: { ...root, children } },
        hasDate,
        outcome: PrivacyOutcome.Added,
    };
}
