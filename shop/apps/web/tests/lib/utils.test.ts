import { describe, expect, it } from 'vitest';

import { cn } from '~/lib/utils';

describe('cn', () => {
    it.each([
        ['p-space-24', 'p-space-16'],
        ['p-4', 'p-space-16'],
        ['px-gutter', 'px-space-24'],
        ['size-size-52', 'size-size-46'],
        ['h-touch', 'h-size-60'],
        ['scroll-mt-below-96', 'scroll-mt-below-112'],
        ['rounded-corner-28', 'rounded-pill'],
        ['rounded-lg', 'rounded-corner-12'],
        ['rounded-panel', 'rounded-corner-44'],
        ['text-19', 'text-24'],
        ['text-sm', 'text-16'],
        ['leading-line-20', 'leading-line-26'],
        ['shadow-md', 'shadow-float'],
        ['ease-linear', 'ease-soft'],
        ['font-sans', 'font-halal'],
        ['link-line', 'link-line-always'],
    ])('keeps only the last of %s and %s', (first, last) => {
        expect(cn(first, last)).toBe(last);
        expect(cn(last, first)).toBe(first);
    });

    it('keeps a line height that stands before a text size', () => {
        expect(cn('leading-[1.3]', 'text-[15px]')).toBe(
            'leading-[1.3] text-[15px]',
        );
        expect(cn('leading-none desktop:leading-tight', 'text-20')).toBe(
            'leading-none desktop:leading-tight text-20',
        );
    });

    it('lets a text size with its own line height win', () => {
        expect(cn('leading-[1.3]', 'text-19/6')).toBe('text-19/6');
    });

    it.each([
        'text-19 text-primary-950',
        'p-space-24 size-size-52 rounded-corner-28',
        'link-line link-line-strong',
        'px-space-24 py-panel',
    ])('keeps %s together', (classes) => {
        expect(cn(classes)).toBe(classes);
    });
});
