import { createCn } from 'cn/config';

const ownStep =
    (...kinds: readonly string[]) =>
    (value: string) =>
        kinds.some(
            (kind) =>
                value.startsWith(`${kind}-`) &&
                /^\d+$/.test(value.slice(kind.length + 1)),
        );

const isPixels = (value: string) => /^\d+$/.test(value);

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
