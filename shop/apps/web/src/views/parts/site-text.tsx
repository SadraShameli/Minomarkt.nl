import type {
    SerializedHeadingNode,
    SerializedTableCellNode,
    SerializedTableNode,
    SerializedTableRowNode,
} from '@payloadcms/richtext-lexical';
import {
    type JSXConverterArgs,
    type JSXConverters,
    RichText,
} from '@payloadcms/richtext-lexical/react';
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical';
import type { ReactNode } from 'react';
import * as z from 'zod';

import { Photo } from '~/components/photo/photo';
import { cn } from '~/lib/utils';
import type { TextNode, TextView } from '~/server/content';

import { PhotoValue } from './block-values';
import { headingIdOf, wordsOf } from './headings';
import { isFilled } from './is-filled';
import { withEntrances } from './text-entrances';

export const TEXT_PHOTO_SIZES = '(max-width: 50em) 92vw, 800px';

const HEADS_A_COLUMN = 1;

const UploadNode = z.object({ value: PhotoValue });

type ShowBlock = (node: unknown) => ReactNode;

function isHeaderRow({ children }: SerializedTableRowNode): boolean {
    return (
        children.length > 0 &&
        children.every(
            (cell) =>
                ((cell as SerializedTableCellNode).headerState &
                    HEADS_A_COLUMN) !==
                0,
        )
    );
}

function TextPhoto({ node }: { readonly node: unknown }) {
    const { value } = UploadNode.parse(node);

    return value && <Photo photo={value} sizes={TEXT_PHOTO_SIZES} />;
}

function tableName(parent: TextNode, place: number): string {
    const heading = parent.children
        ?.slice(0, place)
        .findLast(({ type }) => type === 'heading');
    const title = heading ? wordsOf(heading).trim() : '';

    return title === '' ? 'Tabel' : `Tabel: ${title}`;
}

function convertTable({
    childIndex,
    node,
    nodesToJSX,
    parent,
}: JSXConverterArgs<SerializedTableNode>) {
    const rows = node.children as SerializedTableRowNode[];
    const firstPlainRow = rows.findIndex((row) => !isHeaderRow(row));
    const headerRows = firstPlainRow === -1 ? 0 : firstPlainRow;

    return (
        <div
            aria-label={tableName(parent as TextNode, childIndex)}
            className="typeset-scroll"
            role="region"
            tabIndex={0}
        >
            <table>
                {headerRows > 0 && (
                    <thead>
                        {nodesToJSX({ nodes: rows.slice(0, headerRows) })}
                    </thead>
                )}
                <tbody>{nodesToJSX({ nodes: rows.slice(headerRows) })}</tbody>
            </table>
        </div>
    );
}

function convertCell({
    node,
    nodesToJSX,
    parent,
}: JSXConverterArgs<SerializedTableCellNode>) {
    const children = nodesToJSX({ nodes: node.children });
    const spans = {
        colSpan: node.colSpan ?? 1,
        rowSpan: node.rowSpan ?? 1,
    };

    return node.headerState ? (
        <th
            scope={
                isHeaderRow(parent as unknown as SerializedTableRowNode)
                    ? 'col'
                    : 'row'
            }
            {...spans}
        >
            {children}
        </th>
    ) : (
        <td {...spans}>{children}</td>
    );
}

function convertHeading({
    node,
    nodesToJSX,
}: JSXConverterArgs<SerializedHeadingNode>) {
    const Tag = node.tag;

    return (
        <Tag id={headingIdOf(node)}>
            {nodesToJSX({ nodes: node.children })}
        </Tag>
    );
}

function convertersFor(
    defaults: JSXConverters,
    showBlock: ShowBlock | undefined,
): JSXConverters {
    return {
        ...defaults,
        heading: convertHeading,
        table: convertTable,
        tablecell: convertCell,
        tablerow: ({
            node,
            nodesToJSX,
        }: JSXConverterArgs<SerializedTableRowNode>) => (
            <tr>{nodesToJSX({ nodes: node.children })}</tr>
        ),
        upload: ({ node }: JSXConverterArgs) => <TextPhoto node={node} />,
        ...(showBlock && {
            unknown: ({ node }: JSXConverterArgs) =>
                node.type === 'block' ? showBlock(node) : null,
        }),
    };
}

export type AdaptConverters = (converters: JSXConverters) => JSXConverters;

export interface SiteTextProps {
    readonly adapt?: AdaptConverters;
    readonly className?: string;
    readonly entersByPart?: boolean;
    readonly showBlock?: ShowBlock;
    readonly text: TextView | null;
}

export function SiteText({
    adapt = (converters) => converters,
    className,
    entersByPart = false,
    showBlock,
    text,
}: SiteTextProps) {
    return (
        isFilled(text) && (
            <RichText
                className={cn('typeset-site [&_strong]:font-bold', className)}
                converters={({ defaultConverters }) => {
                    const converters = convertersFor(
                        defaultConverters,
                        showBlock,
                    );
                    return adapt(
                        entersByPart ? withEntrances(converters) : converters,
                    );
                }}
                data={text as unknown as SerializedEditorState}
            />
        )
    );
}
