<?php

declare(strict_types=1);

namespace App\Core;

use App\Helpers\OrderChoicePlacement;
use App\Pages\PasswordPage;
use App\ThirdParty\ACF\Blocks\BlockAccountDashboard;
use App\ThirdParty\ACF\Blocks\BlockCart;
use App\ThirdParty\ACF\Blocks\BlockCheckout;
use App\ThirdParty\ACF\Blocks\BlockKnowledgeBase;
use App\ThirdParty\ACF\Blocks\BlockMenuBoard;
use App\ThirdParty\ACF\Blocks\BlockForm;
use App\ThirdParty\ACF\Blocks\BlockWelcomeOffer;
use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;
use App\ThirdParty\ACF\Blocks\BlockMenuBook;
use App\ThirdParty\ACF\Blocks\BlockProductOverview;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Notifications\ReviewRequest\ReviewRequestOptOut;

enum StorefrontPage: string
{
    case Home = 'home';
    case Catalogue = 'catalogue';
    case Menu = 'menu';
    case Product = 'product';
    case Cart = 'cart';
    case Checkout = 'checkout';
    case Account = 'account';
    case Search = 'search';
    case Article = 'article';
    case KnowledgeBase = 'knowledge_base';
    case Bundle = 'bundle';
    case Bundles = 'bundles';
    case Display = 'menu_tv';
    case Form = 'form';
    case Welcome = 'welcome_offer';
    case Legal = 'legal';
    case Store = 'store';
    case About = 'about';
    case Contact = 'contact';
    case Catering = 'catering';
    case Missing = '404';
    case Notice = 'notice';
    case Page = 'page';
    case Other = 'other';

    /** @var list<self> */
    private const array HEADER_BAR_PAGES = [
        self::Home, self::Missing, self::Legal, self::Account,
        self::Store, self::About, self::Contact, self::Catering, self::KnowledgeBase, self::Article,
        self::Menu, self::Product, self::Bundle, self::Bundles, self::Welcome,
        self::Cart, self::Checkout, self::Search, self::Catalogue, self::Notice, self::Display,
    ];
    private const string STORE_SLUG = 'winkel';
    private const string ABOUT_SLUG = 'over-ons';
    private const string CONTACT_SLUG = 'contact';
    private const string CATERING_SLUG = 'catering';
    private const string LEGAL_DOCUMENT_BLOCK = 'complianz/document';

    public static function showsHeaderBar(): bool
    {
        return array_any(self::HEADER_BAR_PAGES, static fn (self $page): bool => $page->isPresent());
    }

    public static function current(): self
    {
        $placement = OrderChoicePlacement::current();

        return match (true) {
            self::Notice->isPresent() => self::Notice,
            is_404() => self::Missing,
            is_front_page() => self::Home,
            is_search() => self::Search,
            function_exists('is_cart') && is_cart() => self::Cart,
            function_exists('is_checkout') && is_checkout() => self::Checkout,
            function_exists('is_account_page') && is_account_page() => self::Account,
            is_singular('product') => self::Product,
            $placement === OrderChoicePlacement::Catalogue => self::Catalogue,
            $placement === OrderChoicePlacement::Menu => self::Menu,
            is_singular(PostTypeKnowledgeBase::$postTypeName) => self::Article,
            is_singular(Bundle::POST_TYPE) => self::Bundle,
            is_post_type_archive(Bundle::POST_TYPE) => self::Bundles,
            has_block(BlockMenuBoard::blockTypeName()) => self::Display,
            has_block(BlockMenuBook::blockTypeName()) => self::Menu,
            has_block(BlockKnowledgeBase::blockTypeName()) => self::KnowledgeBase,
            has_block(BlockForm::blockTypeName()) => self::Form,
            has_block(BlockWelcomeOffer::blockTypeName()) => self::Welcome,
            is_page() => self::Page,
            default => self::Other,
        };
    }

    public function isPresent(): bool
    {
        $isNotice = ReviewRequestOptOut::isRequested() || PasswordPage::isShown();
        if ($isNotice || $this === self::Notice) {
            return $isNotice && $this === self::Notice;
        }

        return match ($this) {
            self::Home => is_front_page(),
            self::Missing => is_404(),
            self::Legal => is_page() && has_block(self::LEGAL_DOCUMENT_BLOCK),
            self::Cart => (function_exists('is_cart') && is_cart()) || has_block(BlockCart::blockTypeName()),
            self::Checkout => (function_exists('is_checkout') && is_checkout()) || has_block(BlockCheckout::blockTypeName()),
            self::Account => (function_exists('is_account_page') && is_account_page()) || has_block(BlockAccountDashboard::blockTypeName()),
            self::Menu => has_block(BlockMenuBook::blockTypeName()) || OrderChoicePlacement::current() === OrderChoicePlacement::Menu,
            self::Catalogue => (function_exists('is_product_taxonomy') && is_product_taxonomy())
                || OrderChoicePlacement::current() === OrderChoicePlacement::Catalogue || has_block(BlockProductOverview::blockTypeName()),
            self::Search => is_search() && !(function_exists('is_shop') && is_shop()),
            self::Store => is_page(self::STORE_SLUG),
            self::About => is_page(self::ABOUT_SLUG),
            self::Contact => is_page(self::CONTACT_SLUG),
            self::Catering => is_page(self::CATERING_SLUG),
            self::KnowledgeBase => is_page() && has_block(BlockKnowledgeBase::blockTypeName()),
            self::Article => is_singular(PostTypeKnowledgeBase::$postTypeName),
            self::Product => is_singular('product'),
            self::Bundle => is_singular(Bundle::POST_TYPE),
            self::Bundles => is_post_type_archive(Bundle::POST_TYPE),
            self::Welcome => is_page() && has_block(BlockWelcomeOffer::blockTypeName()),
            self::Display => is_page() && has_block(BlockMenuBoard::blockTypeName()),
            default => false,
        };
    }
}
