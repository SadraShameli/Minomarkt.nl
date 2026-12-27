import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const isPixels = (value: string) => /^\d+(?:-\d+)?$/.test(value);

const ownStep =
    (...kinds: readonly string[]) =>
    (value: string) =>
        kinds.some(
            (kind) =>
                value.startsWith(`${kind}-`) &&
                isPixels(value.slice(kind.length + 1)),
        );

const twMerge = extendTailwindMerge({
    override: { conflictingClassGroups: { 'font-size': [] } },
    extend: {
        theme: {
            ease: ['soft', 'spring', 'glide', 'shutter'],
            font: ['halal', 'heading'],
            leading: [ownStep('line')],
            radius: ['panel', 'pill', ownStep('corner')],
            shadow: ['card-pile', 'float', 'popover'],
            spacing: [
                'above-bar',
                'gutter',
                'panel',
                'touch',
                ownStep('space', 'size', 'below'),
            ],
            text: [isPixels],
        },
        classGroups: {
            'bg-image': ['link-line', 'link-line-always'],
        },
    },
});

export function cn(...inputs: ClassValue[]): string {
    return twMerge(clsx(inputs));
}
