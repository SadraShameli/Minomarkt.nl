import type { SerializedHeadingNode } from '@payloadcms/richtext-lexical';
import type {
    JSXConverterArgs,
    JSXConverters,
} from '@payloadcms/richtext-lexical/react';
import { isValidElement, type ReactNode } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';

import { headingIdOf } from './headings';

const ROOT = 'root';
const LIST = 'list';
const LISTS_AND_LETTERS: ReadonlySet<string> = new Set([
    LIST,
    'linebreak',
    'tab',
    'text',
]);

type Convert = (args: JSXConverterArgs) => ReactNode;

function isAtTop({ parent }: JSXConverterArgs): boolean {
    return parent.type === ROOT;
}

function isInTopList({ parent }: JSXConverterArgs): boolean {
    return parent.type === LIST && parent.parent?.type === ROOT;
}

function rising(convert: Convert): Convert {
    return (args) => {
        const part = convert(args);
        return isValidElement<Record<string, unknown>>(part) &&
            (isAtTop(args) || isInTopList(args)) ? (
            <Enter effect={EntranceEffect.Rise} render={part} />
        ) : (
            part
        );
    };
}

function convertHeading(args: JSXConverterArgs<SerializedHeadingNode>) {
    const { node, nodesToJSX } = args;
    const Tag = node.tag;
    const heading = <Tag id={headingIdOf(node)} />;
    const words = nodesToJSX({ nodes: node.children });

    return isAtTop(args) ? (
        <SplitTitle render={heading}>{words}</SplitTitle>
    ) : (
        <Tag id={headingIdOf(node)}>{words}</Tag>
    );
}

export function withEntrances(converters: JSXConverters): JSXConverters {
    const { unknown, upload, ...plain } = converters;
    const entering = Object.entries(plain).map(([type, convert]) => [
        type,
        typeof convert === 'function' && !LISTS_AND_LETTERS.has(type)
            ? rising(convert as Convert)
            : convert,
    ]);

    return {
        ...(Object.fromEntries(entering) as JSXConverters),
        heading: convertHeading,
        unknown,
        upload: (args: JSXConverterArgs) => {
            const photo =
                typeof upload === 'function' ? upload(args as never) : null;
            return isAtTop(args) ? (
                <Enter effect={EntranceEffect.Rise} render={<figure />}>
                    {photo}
                </Enter>
            ) : (
                photo
            );
        },
    };
}
