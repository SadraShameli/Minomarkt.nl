import { describe, expect, it } from 'vitest';

import type { LintNode } from '../rule.ts';
import { askBeforeLeaving } from '../rules/ask-before-leaving.ts';

function name(value: string): LintNode {
    return { name: value, type: 'Identifier' };
}

function text(value: string): LintNode {
    return { type: 'Literal', value };
}

function call(callee: LintNode, type = 'CallExpression'): LintNode {
    return { callee, type };
}

function member(object: string, property: string): LintNode {
    return {
        object: name(object),
        property: name(property),
        type: 'MemberExpression',
    };
}

function use(source: string, imported: string, importKind = 'value'): LintNode {
    return {
        importKind,
        source: text(source),
        specifiers: [
            {
                imported: name(imported),
                local: name(imported),
                type: 'ImportSpecifier',
            },
        ],
        type: 'ImportDeclaration',
    };
}

function useWhole(source: string, local: string): LintNode {
    return {
        source: text(source),
        specifiers: [{ local: name(local), type: 'ImportNamespaceSpecifier' }],
        type: 'ImportDeclaration',
    };
}

function countFindings(...nodes: readonly LintNode[]): number {
    let findings = 0;
    const visitor = askBeforeLeaving.create({
        filename: 'any.ts',
        report: () => {
            findings += 1;
        },
    });
    for (const node of nodes) {
        visitor[node.type]?.(node);
    }
    visitor['Program:exit']?.({ type: 'Program' });
    return findings;
}

const fetchCall = call(name('fetch'));
const question = call(name('mayLeave'));
const newBot = call(name('Bot'), 'NewExpression');

describe('ask before leaving', () => {
    it('finds a client that is made without the question', () => {
        expect(countFindings(use('grammy', 'Bot'), newBot)).toBe(1);
    });

    it('accepts a client after the question', () => {
        expect(countFindings(use('grammy', 'Bot'), question, newBot)).toBe(0);
    });

    it('accepts the question that throws', () => {
        expect(
            countFindings(
                use('grammy', 'Bot'),
                call(name('requireLeave')),
                newBot,
            ),
        ).toBe(0);
    });

    it.each([
        ['grammy', 'InputFile'],
        ['lettermint', 'Webhook'],
    ])('leaves what sends nothing alone: %s %s', (source, imported) => {
        expect(
            countFindings(
                use(source, imported),
                call(name(imported), 'NewExpression'),
            ),
        ).toBe(0);
    });

    it('leaves types and unused names alone', () => {
        expect(countFindings(use('grammy', 'Bot', 'type'))).toBe(0);
        expect(countFindings(use('grammy', 'GrammyError'))).toBe(0);
    });

    it('finds a call through the whole package', () => {
        expect(
            countFindings(
                useWhole('@googleapis/searchconsole', 'google'),
                call(member('google', 'searchconsole')),
            ),
        ).toBe(1);
    });

    it('asks Sentry only at its start', () => {
        const sentry = useWhole('@sentry/bun', 'Sentry');
        expect(countFindings(sentry, call(member('Sentry', 'init')))).toBe(1);
        expect(
            countFindings(sentry, call(member('Sentry', 'captureException'))),
        ).toBe(0);
    });

    it('finds a request to an address outside', () => {
        expect(
            countFindings(text('https://api.example.com/v1'), fetchCall),
        ).toBe(1);
        expect(
            countFindings(
                {
                    type: 'TemplateElement',
                    value: { raw: 'https://api.example.com/' },
                },
                fetchCall,
            ),
        ).toBe(1);
    });

    it.each([
        'https://shop.example.test/menu/',
        'https://localhost:4000',
        '/internal/refresh',
    ])('leaves a request to %s alone', (address) => {
        expect(countFindings(text(address), fetchCall)).toBe(0);
    });
});
