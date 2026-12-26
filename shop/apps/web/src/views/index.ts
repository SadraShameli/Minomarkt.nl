import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';

import { type OpenViewName, ViewName } from './pick-view';
import type { ViewProps } from './types';

export { pickView } from './pick-view';

export const VIEWS: Readonly<Record<OpenViewName, ComponentType<ViewProps>>> =
    {
        [ViewName.About]: dynamic(async () =>
            (await import('./about/about-view')).AboutView,
        ),
        [ViewName.Catering]: dynamic(async () =>
            (await import('./catering/catering-view')).CateringView,
        ),
        [ViewName.Contact]: dynamic(async () =>
            (await import('./contact/contact-view')).ContactView,
        ),
        [ViewName.Home]: dynamic(async () =>
            (await import('./home/home-view')).HomeView,
        ),
        [ViewName.KnowledgeBase]: dynamic(async () =>
            (await import('./knowledge-base/knowledge-base-view'))
                .KnowledgeBaseView,
        ),
        [ViewName.Legal]: dynamic(async () =>
            (await import('./legal/legal-view')).LegalView,
        ),
        [ViewName.Menu]: dynamic(async () =>
            (await import('./menu/menu-view')).MenuView,
        ),
        [ViewName.Plain]: dynamic(async () =>
            (await import('./plain/plain-view')).PlainView,
        ),
        [ViewName.Screen]: dynamic(async () =>
            (await import('./render-blocks')).ScreenView,
        ),
        [ViewName.Store]: dynamic(async () =>
            (await import('./store/store-view')).StoreView,
        ),
    };
