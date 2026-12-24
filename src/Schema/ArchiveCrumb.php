<?php

declare(strict_types=1);

namespace App\Schema;

use App\Addresses\SitePage;
use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;

final readonly class ArchiveCrumb
{
    public function __construct(
        public string $name,
        public string $url,
    ) {
    }

    public static function forPostType(string $postType): ?self
    {
        if ($postType === PostTypeKnowledgeBase::$postTypeName) {
            return self::knowledgeBase();
        }

        $object = get_post_type_object($postType);
        $url = get_post_type_archive_link($postType);
        if (!$object instanceof \WP_Post_Type || !$object->has_archive || !is_string($url)) {
            return null;
        }

        return new self((string) $object->labels->name, $url);
    }

    public static function forTerm(\WP_Term $term): ?self
    {
        $url = get_term_link($term);

        return is_string($url) ? new self($term->name, $url) : null;
    }

    public static function knowledgeBase(): ?self
    {
        $url = SitePage::KnowledgeBase->url();

        return $url !== '' ? new self(html_entity_decode(get_the_title(SitePage::KnowledgeBase->id()), ENT_QUOTES | ENT_HTML5), $url) : null;
    }

    /**
     * @return array{name: string, url: string}
     */
    public function toArray(): array
    {
        return ['name' => $this->name, 'url' => $this->url];
    }
}
