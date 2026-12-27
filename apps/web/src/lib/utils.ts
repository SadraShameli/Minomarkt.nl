import { createCn } from 'cn/config';

const isPixels = (value: string) => /^\d+(?:-\d+)?$/.test(value);

const ownStep =
    (...kinds: readonly string[]) =>
    (value: string) =>
        kinds.some(
            (kind) =>
                value.startsWith(`${kind}-`) &&
                isPixels(value.slice(kind.length + 1)),
        );

export const cn = createCn({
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
