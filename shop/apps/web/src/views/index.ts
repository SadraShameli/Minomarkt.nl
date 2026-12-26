import type { ComponentType } from 'react';

import { AboutView } from './about/about-view';
import { CateringView } from './catering/catering-view';
import { ContactView } from './contact/contact-view';
import { HomeView } from './home/home-view';
import { KnowledgeBaseView } from './knowledge-base/knowledge-base-view';
import { LegalView } from './legal/legal-view';
import { MenuView } from './menu/menu-view';
import { type OpenViewName, ViewName } from './pick-view';
import { PlainView } from './plain/plain-view';
import { ScreenView } from './render-blocks';
import { StoreView } from './store/store-view';
import type { ViewProps } from './types';

export { ArticleView } from './article/article-view';
export { MissingView } from './missing/missing-view';
export { PasswordView } from './password/password-view';
export { pickView } from './pick-view';

export const VIEWS: Readonly<Record<OpenViewName, ComponentType<ViewProps>>> =
    {
        [ViewName.About]: AboutView,
        [ViewName.Catering]: CateringView,
        [ViewName.Contact]: ContactView,
        [ViewName.Home]: HomeView,
        [ViewName.KnowledgeBase]: KnowledgeBaseView,
        [ViewName.Legal]: LegalView,
        [ViewName.Menu]: MenuView,
        [ViewName.Plain]: PlainView,
        [ViewName.Screen]: ScreenView,
        [ViewName.Store]: StoreView,
    };
