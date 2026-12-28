import { KnowledgeBaseView } from './knowledge-base/knowledge-base-view';
import { ViewName } from './pick-view';
import type { Views } from './types';

export const ARTICLES_VIEWS: Views = {
    [ViewName.KnowledgeBase]: KnowledgeBaseView,
};
