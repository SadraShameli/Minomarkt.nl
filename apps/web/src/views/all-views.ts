import dynamic from 'next/dynamic';

import { ViewName } from './pick-view';
import { TEXT_VIEWS } from './text-views';
import type { Views } from './types';

export const ALL_VIEWS: Views = {
    ...TEXT_VIEWS,
    [ViewName.KnowledgeBase]: dynamic(
        async () =>
            (await import('./knowledge-base/knowledge-base-view'))
                .KnowledgeBaseView,
    ),
    [ViewName.Screen]: dynamic(
        async () => (await import('./screen/screen-view')).ScreenView,
    ),
};
