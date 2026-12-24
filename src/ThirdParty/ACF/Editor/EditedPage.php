<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Editor;

use App\Core\Config\OptionsRepository;
use App\Core\StorefrontPage;
use App\ThirdParty\ACF\Blocks\BlockKnowledgeBase;
use App\ThirdParty\ACF\Blocks\BlockMenuBook;
use App\ThirdParty\ACF\Blocks\BlockProductOverview;
use App\ThirdParty\ACF\Blocks\BlockWelcomeOffer;

final class EditedPage
{
    private const string ABOUT_SLUG = 'over-ons';

    private const string CONTACT_SLUG = 'contact';

    public static function of(?\WP_Post $post): ?StorefrontPage
    {
        $restaurant = OptionsRepository::instance()->restaurant();

        return match (true) {
            $post === null => null,
            $post->ID === (int) get_option('page_on_front') => StorefrontPage::Home,
            $post->ID === $restaurant->storePageId() => StorefrontPage::Store,
            $post->ID === $restaurant->cateringPageId() => StorefrontPage::Catering,
            $post->post_name === self::ABOUT_SLUG => StorefrontPage::About,
            $post->post_name === self::CONTACT_SLUG => StorefrontPage::Contact,
            has_block(BlockMenuBook::blockTypeName(), $post) => StorefrontPage::Menu,
            has_block(BlockKnowledgeBase::blockTypeName(), $post) => StorefrontPage::KnowledgeBase,
            has_block(BlockWelcomeOffer::blockTypeName(), $post) => StorefrontPage::Welcome,
            has_block(BlockProductOverview::blockTypeName(), $post) => StorefrontPage::Catalogue,
            default => null,
        };
    }
}
