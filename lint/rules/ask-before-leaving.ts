import { isOutsideAddress, isOutsideImport } from '../outside.ts';
import {
    isNode,
    type LintNode,
    nameOf,
    nodesOf,
    type Rule,
    textOf,
} from '../rule.ts';

const QUESTIONS: ReadonlySet<string> = new Set(['mayLeave', 'requireLeave']);
const FETCH = 'fetch';
const WHOLE_PACKAGE = 'ImportNamespaceSpecifier';

function textOfTemplatePart(node: LintNode): string {
    const { value } = node;
    return typeof value === 'object' &&
        value !== null &&
        'raw' in value &&
        typeof value.raw === 'string'
        ? value.raw
        : '';
}

export const askBeforeLeaving: Rule = {
    create(context) {
        const clients = new Set<string>();
        const packages = new Map<string, string>();
        const leaving: LintNode[] = [];
        const fetching: LintNode[] = [];
        let asks = false;
        let namesOutsideAddress = false;

        const readCall = (node: LintNode): void => {
            const { callee } = node;
            const name = nameOf(callee);
            if (name !== undefined && QUESTIONS.has(name)) {
                asks = true;
            } else if (name === FETCH) {
                fetching.push(node);
            } else if (name !== undefined && clients.has(name)) {
                leaving.push(node);
            } else if (isNode(callee) && callee.type === 'MemberExpression') {
                const source = packages.get(nameOf(callee.object) ?? '');
                const member = nameOf(callee.property);
                if (
                    source !== undefined &&
                    member !== undefined &&
                    isOutsideImport(source, member)
                ) {
                    leaving.push(node);
                }
            }
        };

        const readAddress = (text: string): void => {
            namesOutsideAddress ||= isOutsideAddress(text);
        };

        return {
            CallExpression: readCall,
            ImportDeclaration(node) {
                const source = textOf(node.source);
                if (source === undefined || node.importKind === 'type') {
                    return;
                }
                for (const specifier of nodesOf(node.specifiers)) {
                    const local = nameOf(specifier.local);
                    if (local === undefined) {
                        continue;
                    }
                    if (specifier.type === WHOLE_PACKAGE) {
                        packages.set(local, source);
                    } else if (
                        isOutsideImport(
                            source,
                            nameOf(specifier.imported) ?? local,
                        )
                    ) {
                        clients.add(local);
                    }
                }
            },
            Literal(node) {
                readAddress(textOf(node) ?? '');
            },
            NewExpression: readCall,
            'Program:exit'() {
                if (asks) {
                    return;
                }
                const found = namesOutsideAddress
                    ? [...leaving, ...fetching]
                    : leaving;
                for (const node of found) {
                    context.report({ messageId: 'unasked', node });
                }
            },
            TemplateElement(node) {
                readAddress(textOfTemplatePart(node));
            },
        };
    },
    meta: {
        messages: {
            unasked:
                'This reaches a service outside the shop. Ask mayLeave(service, receiver) in this file first.',
        },
        schema: [],
        type: 'problem',
    },
};
