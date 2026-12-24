<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Editor;

use App\Addresses\SitePage;
use App\Core\StorefrontPage;
use App\ThirdParty\ACF\Blocks\BlockKnowledgeBase;
use App\ThirdParty\ACF\Blocks\BlockMenuBook;
use App\ThirdParty\ACF\Blocks\BlockProductOverview;
use App\ThirdParty\ACF\Blocks\BlockWelcomeOffer;

final class EditedPage
{
    public static function of(?\WP_Post $post): ?StorefrontPage
    {
        return match (true) {
            $post === null => null,
            $post->ID === (int) get_option('page_on_front') => StorefrontPage::Home,
            $post->ID === SitePage::Store->id() => StorefrontPage::Store,
            $post->ID === SitePage::Catering->id() => StorefrontPage::Catering,
            $post->ID === SitePage::About->id() => StorefrontPage::About,
            $post->ID === SitePage::Contact->id() => StorefrontPage::Contact,
            has_block(BlockMenuBook::blockTypeName(), $post) => StorefrontPage::Menu,
            has_block(BlockKnowledgeBase::blockTypeName(), $post) => StorefrontPage::KnowledgeBase,
            has_block(BlockWelcomeOffer::blockTypeName(), $post) => StorefrontPage::Welcome,
            has_block(BlockProductOverview::blockTypeName(), $post) => StorefrontPage::Catalogue,
            default => null,
        };
    }
}
