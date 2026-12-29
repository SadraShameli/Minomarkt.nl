import dynamic from 'next/dynamic';

import { ViewName } from './pick-view';
import type { Views } from './types';

export const TEXT_VIEWS = {
    [ViewName.About]: dynamic(
        async () => (await import('./about/about-view')).AboutView,
    ),
    [ViewName.Catering]: dynamic(
        async () => (await import('./catering/catering-view')).CateringView,
    ),
    [ViewName.Contact]: dynamic(
        async () => (await import('./contact/contact-view')).ContactView,
    ),
    [ViewName.Home]: dynamic(
        async () => (await import('./home/home-view')).HomeView,
    ),
    [ViewName.Legal]: dynamic(
        async () => (await import('./legal/legal-view')).LegalView,
    ),
    [ViewName.Menu]: dynamic(
        async () => (await import('./menu/menu-view')).MenuView,
    ),
    [ViewName.Plain]: dynamic(
        async () => (await import('./plain/plain-view')).PlainView,
    ),
    [ViewName.Store]: dynamic(
        async () => (await import('./store/store-view')).StoreView,
    ),
} as const satisfies Views;
