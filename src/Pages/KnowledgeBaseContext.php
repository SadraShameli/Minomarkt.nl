<?php

declare(strict_types=1);

namespace App\Pages;

final class KnowledgeBaseContext
{
    /**
     * @return array<string, mixed>
     */
    public static function build(PageBlocks $blocks, \WP_Post $page): array
    {
        $hero = $blocks->first('shop-hero');
        $articles = $blocks->first('knowledge-base');

        return [
            'opening' => PageOpening::of($hero, $page),
            'articlesTitle' => $articles?->text('title'),
            'articles' => KnowledgeBaseArticles::requested(),
            'rest' => $blocks->except($hero, $articles),
        ];
    }
}
