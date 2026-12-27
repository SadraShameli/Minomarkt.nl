import { randomUUID } from 'node:crypto';

import type { TextPart } from '@minomarkt/infra/start-data/data/pages';

import { textOf } from './tools';

const CONSENT_SWITCHES = 'consent-switches';
const CONSENT_ANCHOR = 'toestemming';
const ITALIC = 2;

function paragraphOf(text: string) {
    return textOf(text).root.children;
}

function blockOf(blockType: string, values: object = {}) {
    return {
        fields: { blockName: '', blockType, id: randomUUID(), ...values },
        format: '',
        type: 'block',
        version: 2,
    };
}

function nodesOf(part: TextPart): readonly object[] {
    switch (part.kind) {
        case 'introduction': {
            return paragraphOf(part.text).map((node) => ({
                ...node,
                children: node.children.map((letters) => ({
                    ...letters,
                    format: ITALIC,
                })),
            }));
        }
        case 'paragraph': {
            return paragraphOf(part.text);
        }
        case 'title': {
            return paragraphOf(part.text).map(
                ({ textFormat: _, ...node }) => ({
                    ...node,
                    tag: 'h2',
                    type: 'heading',
                }),
            );
        }
        case 'folds': {
            return [
                blockOf('accordion', {
                    items: part.folds.map(({ answer, question }) => ({
                        answer: textOf(answer),
                        id: randomUUID(),
                        question,
                    })),
                    useQuestions: false,
                }),
            ];
        }
        case 'block': {
            return [
                blockOf(
                    part.block,
                    part.block === CONSENT_SWITCHES
                        ? { anchor: CONSENT_ANCHOR }
                        : {},
                ),
            ];
        }
    }
}

export function textOfPage(parts: readonly TextPart[]) {
    if (parts.length === 0) {
        return null;
    }
    const { root } = textOf();
    return { root: { ...root, children: parts.flatMap(nodesOf) } };
}
