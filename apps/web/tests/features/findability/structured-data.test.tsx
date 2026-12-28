import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StructuredData } from '~/features/findability/structured-data';

const SCRIPT = 'script[type="application/ld+json"]';

function node(name: string) {
    return { '@type': 'WebSite', name } as const;
}

describe('StructuredData', () => {
    it('gives one graph, without what is not there', () => {
        const { container } = render(
            <StructuredData
                address="/contact/"
                nodes={[node('Eén'), null, node('Twee')]}
            />,
        );
        const scripts = container.querySelectorAll(SCRIPT);
        expect(scripts).toHaveLength(1);
        expect(JSON.parse(scripts[0]?.textContent ?? '')).toEqual({
            '@context': 'https://schema.org',
            '@graph': [node('Eén'), node('Twee')],
        });
    });

    it('cannot be ended by a text', () => {
        const name = '</script><script>alert(1)</script>';
        const { container } = render(
            <StructuredData address="/" nodes={[node(name)]} />,
        );
        const text = container.querySelector(SCRIPT)?.textContent ?? '';
        expect(text).not.toContain('<');
        expect(JSON.parse(text)).toMatchObject({ '@graph': [{ name }] });
    });

    it.each([
        ['a private address', '/winkelmail/', [node('Site')]],
        ['a page without nodes', '/contact/', [null]],
    ])('says nothing for %s', (_name, address, nodes) => {
        const { container } = render(
            <StructuredData address={address} nodes={nodes} />,
        );
        expect(container.querySelector(SCRIPT)).toBeNull();
    });
});
