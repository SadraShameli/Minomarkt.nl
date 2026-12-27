import { blocks } from '~/content/lists/blocks';
import { mayStandInText } from '~/content/utilities/screen-blocks';

export const blocksInText = blocks.filter(({ slug }) => mayStandInText(slug));
