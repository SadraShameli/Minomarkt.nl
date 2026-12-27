import { relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Border, findCrossedBorder } from '../crossed-border.ts';
import { type LintNode, type Rule, textOf } from '../rule.ts';

const SHOP_FOLDER = fileURLToPath(new URL('../../', import.meta.url));

export const borders: Rule = {
    create(context) {
        const file = relative(SHOP_FOLDER, context.filename)
            .split(sep)
            .join('/');
        const check = (node: LintNode): void => {
            const source = textOf(node.source);
            const border =
                source === undefined
                    ? undefined
                    : findCrossedBorder(file, source);
            if (border !== undefined) {
                context.report({ messageId: border, node });
            }
        };
        return {
            ExportAllDeclaration: check,
            ExportNamedDeclaration: check,
            ImportDeclaration: check,
            ImportExpression: check,
        };
    },
    meta: {
        messages: {
            [Border.Feature]:
                'Use another feature only through its index.ts, or a path that between-parts.md fixes.',
            [Border.Module]:
                'A module knows no other module. Join them in a workflow or in links/.',
        },
        schema: [],
        type: 'problem',
    },
};
