import { describe, expect, it } from 'vitest';

import { cn } from '~/lib/utils';

describe('cn', () => {
    it.each([
        ['p-space-20-24', 'p-space-14-16'],
        ['p-4', 'p-space-14-16'],
        ['px-gutter', 'px-space-20-24'],
        ['size-size-44-52', 'size-size-44-46'],
        ['h-touch', 'h-size-52-60'],
        ['scroll-mt-below-84-96', 'scroll-mt-below-97-112'],
        ['rounded-corner-24-28', 'rounded-pill'],
        ['rounded-lg', 'rounded-corner-10-12'],
        ['rounded-panel', 'rounded-corner-38-44'],
        ['text-17-19', 'text-22-24'],
        ['text-sm', 'text-15-16'],
        ['leading-line-20-22', 'leading-line-52-60'],
        ['shadow-md', 'shadow-float'],
        ['ease-linear', 'ease-soft'],
        ['font-sans', 'font-halal'],
        ['link-line', 'link-line-always'],
        ['bg-none', 'link-line'],
        ['gap-space-9-10', 'gap-2'],
        ['mt-below-73-82', 'mt-0'],
        ['w-size-114-132', 'w-full'],
        ['top-gutter', 'top-4'],
        ['shadow-card-pile', 'shadow-none'],
        ['ease-spring', 'ease-[ease-in]'],
        ['desktop:p-panel', 'desktop:p-0'],
        ['hover:rounded-pill', 'hover:rounded-corner-14-16'],
        ['text-15-16!', 'text-16-18!'],
        ['text-white', 'text-primary-950'],
    ])('keeps only the last of %s and %s', (first, last) => {
        expect(cn(first, last)).toBe(last);
        expect(cn(last, first)).toBe(first);
    });

    it('keeps a line height that stands before a text size', () => {
        expect(cn('leading-[1.3]', 'text-[15px]')).toBe(
            'leading-[1.3] text-[15px]',
        );
        expect(cn('leading-none desktop:leading-tight', 'text-18-20')).toBe(
            'leading-none desktop:leading-tight text-18-20',
        );
    });

    it('lets a text size with its own line height win', () => {
        expect(cn('leading-[1.3]', 'text-17-19/6')).toBe('text-17-19/6');
    });

    it.each([
        ['p-space-20-24 px-gutter', 'p-4', 'p-4'],
        ['size-touch', 'h-size-52-60', 'size-touch h-size-52-60'],
        ['h-touch w-touch', 'size-size-44-52', 'size-size-44-52'],
        [
            'rounded-panel',
            'rounded-b-corner-24-28',
            'rounded-panel rounded-b-corner-24-28',
        ],
        ['rounded-b-corner-24-28', 'rounded-panel', 'rounded-panel'],
        ['p-gutter', 'desktop:p-panel', 'p-gutter desktop:p-panel'],
    ])('makes of %s and %s: %s', (first, last, both) => {
        expect(cn(first, last)).toBe(both);
    });

    it('joins lists and leaves out what is not true', () => {
        expect(cn('flex', false, null, undefined, ['gap-2', ['p-4']])).toBe(
            'flex gap-2 p-4',
        );
    });

    it.each([
        'text-17-19 text-primary-950',
        'p-space-20-24 size-size-44-52 rounded-corner-24-28',
        'link-line link-line-strong',
        'px-space-20-24 py-panel',
    ])('keeps %s together', (classes) => {
        expect(cn(classes)).toBe(classes);
    });
});
