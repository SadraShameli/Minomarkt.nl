import { Accordion } from '~/blocks/accordion/accordion';
import { AccountDashboard } from '~/blocks/account-dashboard/account-dashboard';
import { Bundle } from '~/blocks/bundle/bundle';
import { Cart } from '~/blocks/cart/cart';
import { CheckoutOnOtherPage } from '~/blocks/checkout/checkout';
import { CompanyDetails } from '~/blocks/company-details/company-details';
import { ConsentSwitches } from '~/blocks/consent-switches/consent-switches';
import { CookieList } from '~/blocks/cookie-list/cookie-list';
import { Counter } from '~/blocks/counter/counter';
import { Form } from '~/blocks/form/form';
import { GoogleMap } from '~/blocks/google-map/google-map';
import { HeroHeaderCompact } from '~/blocks/hero-header-compact/hero-header-compact';
import { ImageGrid } from '~/blocks/image-grid/image-grid';
import { KnowledgeBase } from '~/blocks/knowledge-base/knowledge-base';
import { LatestArticles } from '~/blocks/latest-articles/latest-articles';
import { MenuBoard } from '~/blocks/menu-board/menu-board';
import { MenuBook } from '~/blocks/menu-book/menu-book';
import { OrderingFacts } from '~/blocks/ordering-facts/ordering-facts';
import { PhotoGallery } from '~/blocks/photo-gallery/photo-gallery';
import { ProductOverview } from '~/blocks/product-overview/product-overview';
import { ProductSelection } from '~/blocks/product-selection/product-selection';
import { ShopHero } from '~/blocks/shop-hero/shop-hero';
import { SliderQuote } from '~/blocks/slider-quote/slider-quote';
import { SplitContent } from '~/blocks/split-content/split-content';
import { SplitIcon } from '~/blocks/split-icon/split-icon';
import { WelcomeOffer } from '~/blocks/welcome-offer/welcome-offer';

export const blockViews = {
    accordion: Accordion,
    'account-dashboard': AccountDashboard,
    bundle: Bundle,
    cart: Cart,
    checkout: CheckoutOnOtherPage,
    'company-details': CompanyDetails,
    'consent-switches': ConsentSwitches,
    'cookie-list': CookieList,
    counter: Counter,
    form: Form,
    'google-map': GoogleMap,
    'hero-header-compact': HeroHeaderCompact,
    'image-grid': ImageGrid,
    'knowledge-base': KnowledgeBase,
    'latest-articles': LatestArticles,
    'menu-board': MenuBoard,
    'menu-book': MenuBook,
    'ordering-facts': OrderingFacts,
    'photo-gallery': PhotoGallery,
    'product-overview': ProductOverview,
    'product-selection': ProductSelection,
    'shop-hero': ShopHero,
    'slider-quote': SliderQuote,
    'split-content': SplitContent,
    'split-icon': SplitIcon,
    'welcome-offer': WelcomeOffer,
} as const;
