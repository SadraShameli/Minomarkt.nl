import type { LayoutScreenProps } from '~/scripts/menu-book-tv/variants/LayoutScreenProps';

import type { CremeConfig } from './CremeConfig';

export interface CremeScreenProps extends LayoutScreenProps<CremeConfig> {
    title: string;
}
