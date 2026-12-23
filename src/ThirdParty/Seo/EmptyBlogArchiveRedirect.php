<?php

declare(strict_types=1);

namespace App\ThirdParty\Seo;

use App\Core\Bootable;
use App\Schema\ArchiveCrumb;

final class EmptyBlogArchiveRedirect implements Bootable
{
    public function boot(): void
    {
        add_filter('pre_handle_404', [$this, 'redirect'], 10, 2);
    }

    public function redirect(bool $isHandled, \WP_Query $query): bool
    {
        if (is_admin() || $query->posts !== [] || !self::isBlogArchive($query)) {
            return $isHandled;
        }

        $knowledgeBase = ArchiveCrumb::knowledgeBase();
        if ($knowledgeBase === null) {
            error_log('[Mino SEO] Empty blog archive requested but the knowledge base page is not configured; serving the archive');

            return $isHandled;
        }

        wp_safe_redirect($knowledgeBase->url, 301);
        exit;
    }

    private static function isBlogArchive(\WP_Query $query): bool
    {
        return $query->is_category()
            || $query->is_tag()
            || $query->is_tax(BlogTaxonomy::Format->value)
            || $query->is_date()
            || $query->is_home();
    }
}
