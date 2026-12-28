import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { QrCode } from '~/features/menu-designs/kit/qr-code';

const ADDRESS = 'https://delivery.example.test/';
const SQUARES = 29;

it('fills its place without a border, in the colour of the text', () => {
    render(<QrCode address={ADDRESS} />);
    const code = screen.getByRole('img', { name: ADDRESS });

    expect(code.getAttribute('viewBox')).toBe(`0 0 ${SQUARES} ${SQUARES}`);
    expect(code.getAttribute('class')).toBe('block size-full');
    expect(
        [...code.querySelectorAll('path')].map((path) => [
            path.getAttribute('fill'),
            path.getAttribute('shape-rendering'),
        ]),
    ).toEqual([
        ['transparent', 'crispEdges'],
        ['currentColor', 'crispEdges'],
    ]);
});
