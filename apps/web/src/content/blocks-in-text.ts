import { blocks } from '~/content/lists/blocks';
import { SCREEN_BLOCKS } from '~/content/screen-blocks';

export const blocksInText = blocks.filter(
    ({ slug }) => !SCREEN_BLOCKS.includes(slug),
);
