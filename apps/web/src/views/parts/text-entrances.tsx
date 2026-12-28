import type { SerializedHeadingNode } from '@payloadcms/richtext-lexical';
import type {
    JSXConverterArgs,
    JSXConverters,
} from '@payloadcms/richtext-lexical/react';
import { isValidElement, type ReactElement, type ReactNode } from 'react';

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

interface ShownProps {
    readonly [name: string]: unknown;
    readonly children?: ReactNode;
}

export type Shown = ReactElement<ShownProps>;

type Convert = (args: JSXConverterArgs) => ReactNode;

export function isAtTop({ parent }: JSXConverterArgs): boolean {
    return parent.type === ROOT;
}

export function isInTopList({ parent }: JSXConverterArgs): boolean {
    return parent.type === LIST && parent.parent?.type === ROOT;
}

export function adaptWith(
    convert: unknown,
    isWanted: (args: JSXConverterArgs) => boolean,
    show: (shown: Shown) => ReactNode,
): Convert {
    return (args) => {
        const shown = (convert as Convert)(args);
        return isValidElement<ShownProps>(shown) && isWanted(args)
            ? show(shown)
            : shown;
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
            ? adaptWith(
                  convert,
                  (args) => isAtTop(args) || isInTopList(args),
                  (shown) => (
                      <Enter effect={EntranceEffect.Rise} render={shown} />
                  ),
              )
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
