import type { Graph, Thing } from 'schema-dts';

import { isPrivateAddress } from '~/features/measuring';

interface StructuredDataProps {
    readonly address: string;
    readonly nodes: readonly (Thing | null)[];
}

export function StructuredData({ address, nodes }: StructuredDataProps) {
    const filled = nodes.filter((node) => node !== null);
    if (filled.length === 0 || isPrivateAddress(address)) {
        return null;
    }
    const graph: Graph = {
        '@context': 'https://schema.org',
        '@graph': filled,
    };
    return (
        <script
            dangerouslySetInnerHTML={{
                __html: JSON.stringify(graph).replaceAll(
                    '<',
                    String.raw`\u003c`,
                ),
            }}
            type="application/ld+json"
        />
    );
}
