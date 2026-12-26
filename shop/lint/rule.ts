export interface LintNode {
    readonly [field: string]: unknown;
    readonly type: string;
}

export interface RuleContext {
    readonly filename: string;
    readonly report: (finding: {
        readonly data?: Readonly<Record<string, string>>;
        readonly messageId: string;
        readonly node: LintNode;
    }) => void;
}

export type Visitor = Readonly<Record<string, (node: LintNode) => void>>;

export interface Rule {
    readonly create: (context: RuleContext) => Visitor;
    readonly meta: {
        readonly messages: Readonly<Record<string, string>>;
        readonly schema: readonly [];
        readonly type: 'problem';
    };
}

export function isNode(value: unknown): value is LintNode {
    return (
        typeof value === 'object' &&
        value !== null &&
        'type' in value &&
        typeof value.type === 'string'
    );
}

export function nodesOf(value: unknown): readonly LintNode[] {
    return Array.isArray(value) ? value.filter(isNode) : [];
}

export function nameOf(value: unknown): string | undefined {
    return isNode(value) &&
        value.type === 'Identifier' &&
        typeof value.name === 'string'
        ? value.name
        : undefined;
}

export function textOf(value: unknown): string | undefined {
    return isNode(value) &&
        value.type === 'Literal' &&
        typeof value.value === 'string'
        ? value.value
        : undefined;
}
