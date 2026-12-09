<?php

declare(strict_types=1);

namespace App\Schema;

use App\Helpers\HtmlText;

final readonly class ArticleSchema
{
    private const int DESCRIPTION_WORDS = 30;

    public function __construct(private \WP_Post $post)
    {
    }

    /**
     * @return array<string, mixed>
     */
    public function build(): array
    {
        $url = (string) get_permalink($this->post);
        $organization = SchemaNode::Organization->reference();

        $article = [
            '@type' => 'Article',
            '@id' => $url . '#article',
            'mainEntityOfPage' => $url,
            'headline' => html_entity_decode(get_the_title($this->post), ENT_QUOTES | ENT_HTML5),
            'description' => $this->description(),
            'datePublished' => (string) get_post_time('c', false, $this->post),
            'dateModified' => (string) get_post_modified_time('c', false, $this->post),
            'inLanguage' => get_bloginfo('language'),
            'author' => $organization,
            'publisher' => $organization,
        ];

        $image = get_the_post_thumbnail_url($this->post, 'full');
        if (is_string($image) && $image !== '') {
            $article['image'] = $image;
        }

        return $article;
    }

    private function description(): string
    {
        return HtmlText::excerpt($this->post, self::DESCRIPTION_WORDS);
    }
}
