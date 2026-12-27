import { blocks } from '~/content/lists/blocks';
import { mayStandInText } from '~/content/screen-blocks';

export const blocksInText = blocks.filter(({ slug }) => mayStandInText(slug));
