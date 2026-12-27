import { Accordion as ViewAccordion } from '~/blocks/accordion/accordion';
import { AccountDashboard as ViewAccountDashboard } from '~/blocks/account-dashboard/account-dashboard';
import { Bundle as ViewBundle } from '~/blocks/bundle/bundle';
import { Cart as ViewCart } from '~/blocks/cart/cart';
import { Checkout as ViewCheckout } from '~/blocks/checkout/checkout';
import { CompanyDetails as ViewCompanyDetails } from '~/blocks/company-details/company-details';
import { ConsentSwitches as ViewConsentSwitches } from '~/blocks/consent-switches/consent-switches';
import { CookieList as ViewCookieList } from '~/blocks/cookie-list/cookie-list';
import { Counter as ViewCounter } from '~/blocks/counter/counter';
import { Form as ViewForm } from '~/blocks/form/form';
import { GoogleMap as ViewGoogleMap } from '~/blocks/google-map/google-map';
import { HeroHeaderCompact as ViewHeroHeaderCompact } from '~/blocks/hero-header-compact/hero-header-compact';
import { ImageGrid as ViewImageGrid } from '~/blocks/image-grid/image-grid';
import { KnowledgeBase as ViewKnowledgeBase } from '~/blocks/knowledge-base/knowledge-base';
import { LatestArticles as ViewLatestArticles } from '~/blocks/latest-articles/latest-articles';
import { MenuBoard as ViewMenuBoard } from '~/blocks/menu-board/menu-board';
import { MenuBook as ViewMenuBook } from '~/blocks/menu-book/menu-book';
import { OrderingFacts as ViewOrderingFacts } from '~/blocks/ordering-facts/ordering-facts';
import { PhotoGallery as ViewPhotoGallery } from '~/blocks/photo-gallery/photo-gallery';
import { ProductOverview as ViewProductOverview } from '~/blocks/product-overview/product-overview';
import { ProductSelection as ViewProductSelection } from '~/blocks/product-selection/product-selection';
import { ShopHero as ViewShopHero } from '~/blocks/shop-hero/shop-hero';
import { SliderQuote as ViewSliderQuote } from '~/blocks/slider-quote/slider-quote';
import { SplitContent as ViewSplitContent } from '~/blocks/split-content/split-content';
import { SplitIcon as ViewSplitIcon } from '~/blocks/split-icon/split-icon';
import { WelcomeOffer as ViewWelcomeOffer } from '~/blocks/welcome-offer/welcome-offer';
export const blockViews = {
    'accordion': ViewAccordion,
    'account-dashboard': ViewAccountDashboard,
    'bundle': ViewBundle,
    'cart': ViewCart,
    'checkout': ViewCheckout,
    'company-details': ViewCompanyDetails,
    'consent-switches': ViewConsentSwitches,
    'cookie-list': ViewCookieList,
    'counter': ViewCounter,
    'form': ViewForm,
    'google-map': ViewGoogleMap,
    'hero-header-compact': ViewHeroHeaderCompact,
    'image-grid': ViewImageGrid,
    'knowledge-base': ViewKnowledgeBase,
    'latest-articles': ViewLatestArticles,
    'menu-board': ViewMenuBoard,
    'menu-book': ViewMenuBook,
    'ordering-facts': ViewOrderingFacts,
    'photo-gallery': ViewPhotoGallery,
    'product-overview': ViewProductOverview,
    'product-selection': ViewProductSelection,
    'shop-hero': ViewShopHero,
    'slider-quote': ViewSliderQuote,
    'split-content': ViewSplitContent,
    'split-icon': ViewSplitIcon,
    'welcome-offer': ViewWelcomeOffer,
} as const;
