import type { Block } from 'payload';

import { accordion } from '~/blocks/accordion/config';
import { accountDashboard } from '~/blocks/account-dashboard/config';
import { bundle } from '~/blocks/bundle/config';
import { cart } from '~/blocks/cart/config';
import { catering } from '~/blocks/catering/config';
import { checkout } from '~/blocks/checkout/config';
import { companyDetails } from '~/blocks/company-details/config';
import { consentSwitches } from '~/blocks/consent-switches/config';
import { contact } from '~/blocks/contact/config';
import { cookieList } from '~/blocks/cookie-list/config';
import { counter } from '~/blocks/counter/config';
import { form } from '~/blocks/form/config';
import { googleMap } from '~/blocks/google-map/config';
import { heroHeaderCompact } from '~/blocks/hero-header-compact/config';
import { home } from '~/blocks/home/config';
import { imageGrid } from '~/blocks/image-grid/config';
import { knowledgeBase } from '~/blocks/knowledge-base/config';
import { latestArticles } from '~/blocks/latest-articles/config';
import { menuBoard } from '~/blocks/menu-board/config';
import { menuBook } from '~/blocks/menu-book/config';
import { orderingFacts } from '~/blocks/ordering-facts/config';
import { photoGallery } from '~/blocks/photo-gallery/config';
import { productOverview } from '~/blocks/product-overview/config';
import { productSelection } from '~/blocks/product-selection/config';
import { shopHero } from '~/blocks/shop-hero/config';
import { sliderQuote } from '~/blocks/slider-quote/config';
import { splitContent } from '~/blocks/split-content/config';
import { splitIcon } from '~/blocks/split-icon/config';
import { welcomeOffer } from '~/blocks/welcome-offer/config';
import { mayStandInText } from '~/content/utilities/screen-blocks';

export const blocks: Block[] = [
    accordion,
    accountDashboard,
    bundle,
    cart,
    catering,
    checkout,
    companyDetails,
    consentSwitches,
    contact,
    cookieList,
    counter,
    form,
    googleMap,
    heroHeaderCompact,
    home,
    imageGrid,
    knowledgeBase,
    latestArticles,
    menuBoard,
    menuBook,
    orderingFacts,
    photoGallery,
    productOverview,
    productSelection,
    shopHero,
    sliderQuote,
    splitContent,
    splitIcon,
    welcomeOffer,
];

export const blocksInText = blocks.filter(({ slug }) => mayStandInText(slug));
