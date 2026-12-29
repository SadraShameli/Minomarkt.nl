import { dateText } from '@minomarkt/shared/format';
import type { Locale } from '@minomarkt/shared/values/locale';
import * as z from 'zod';

const BOLD = 1;
const WRITTEN_DATE = /\d{1,2}\.? \p{L}+ \d{4}/u;
const NO_DATE = 'No date was found at the top';

export const PageOutcome = {
    Added: 'added',
    Present: 'present',
    NoSection: 'no-section',
} as const;

export interface TextNode {
    readonly children?: TextNode[] | undefined;
    readonly text?: string | undefined;
    readonly type: string;
    readonly [key: string]: unknown;
}

export const TextNode: z.ZodType<TextNode> = z.looseObject({
    get children() {
        return z.array(TextNode).optional();
    },
    text: z.string().optional(),
    type: z.string(),
});

export const Document = z.looseObject({
    root: z.looseObject({ children: z.array(TextNode), type: z.string() }),
});
export type Document = z.infer<typeof Document>;

const Branch = z.record(z.string(), z.unknown());

type Change = (node: Record<string, unknown>) => Record<string, unknown>;

export function everyNode(value: unknown, change: Change): unknown {
    if (Array.isArray(value)) {
        return value.map((child) => everyNode(child, change));
    }
    const node = Branch.safeParse(value);
    if (!node.success) {
        return value;
    }
    return change(
        Object.fromEntries(
            Object.entries(node.data).map(([key, child]) => [
                key,
                everyNode(child, change),
            ]),
        ),
    );
}

export type PageChange =
    | {
          readonly document: Document;
          readonly outcome: typeof PageOutcome.Added;
          readonly warnings: readonly string[];
      }
    | {
          readonly outcome:
              typeof PageOutcome.NoSection | typeof PageOutcome.Present;
      };

export function wordsOf({ children = [], text = '' }: TextNode): string {
    return `${text}${children.map(wordsOf).join('')}`;
}

export function plainText(words: string, isBold = false): TextNode {
    return {
        detail: 0,
        format: isBold ? BOLD : 0,
        mode: 'normal',
        style: '',
        text: words,
        type: 'text',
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

export function datedToday(
    document: Document,
    locale: Locale,
    now: Date,
    warnings: readonly string[] = [],
): PageChange {
    const { root } = document;
    const [first, ...rest] = root.children;
    if (first === undefined || !WRITTEN_DATE.test(wordsOf(first))) {
        return {
            document,
            outcome: PageOutcome.Added,
            warnings: [...warnings, NO_DATE],
        };
    }
    const children = [dated(first, dateText(now, locale)), ...rest];
    return {
        document: { ...document, root: { ...root, children } },
        outcome: PageOutcome.Added,
        warnings,
    };
}
