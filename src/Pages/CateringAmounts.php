<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Content\PostStatus;
use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;

final readonly class CateringAmounts
{
    public const string TITLE = 'amounts_title';

    public const string DISHES = 'portions';

    public const string ARTICLE = 'amounts_article';

    /**
     * @param list<CateringAmount> $dishes
     */
    private function __construct(
        public string $title,
        public array $dishes,
        public ?PageLink $article,
    ) {
    }

    public static function of(?PageBlock $form): ?self
    {
        $dishes = CateringAmount::listOf($form?->rows(self::DISHES) ?? []);

        return $form !== null && $dishes !== [] ? new self($form->text(self::TITLE), $dishes, self::article((int) $form->text(self::ARTICLE))) : null;
    }

    private static function article(int $id): ?PageLink
    {
        $article = $id > 0 ? get_post($id) : null;

        return $article instanceof \WP_Post && $article->post_type === PostTypeKnowledgeBase::$postTypeName && $article->post_status === PostStatus::Publish->value
            ? new PageLink(html_entity_decode(get_the_title($article), ENT_QUOTES | ENT_HTML5), (string) get_permalink($article))
            : null;
    }
}
