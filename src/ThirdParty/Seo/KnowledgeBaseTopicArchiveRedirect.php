<?php

declare(strict_types=1);

namespace App\ThirdParty\Seo;

use App\Core\Bootable;
use App\Schema\ArchiveCrumb;
use App\ThirdParty\ACF\Taxonomies\TaxonomyKnowledgeBaseTopic;
use App\ThirdParty\Facet\KnowledgeBaseFacet;

final class KnowledgeBaseTopicArchiveRedirect implements Bootable
{
    public function boot(): void
    {
        add_action('template_redirect', [$this, 'redirect'], 1);
    }

    public function redirect(): void
    {
        if (!is_tax(TaxonomyKnowledgeBaseTopic::$taxonomyName)) {
            return;
        }

        $topic = get_queried_object();
        $knowledgeBase = ArchiveCrumb::knowledgeBase();
        if (!$topic instanceof \WP_Term || $knowledgeBase === null) {
            error_log('[Mino SEO] Knowledge base topic archive requested but the knowledge base page is not configured; serving the archive');

            return;
        }

        wp_safe_redirect(add_query_arg(KnowledgeBaseFacet::Category->urlVar(), $topic->slug, $knowledgeBase->url), 301);
        exit;
    }
}
