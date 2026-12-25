<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

final readonly class KnownPost
{
    public function __construct(
        public string $type,
        public string $slug,
    ) {
    }

    public function name(): string
    {
        return $this->type . '/' . $this->slug;
    }

    public function find(): ?\WP_Post
    {
        $post = get_page_by_path($this->slug, OBJECT, $this->type);

        return $post instanceof \WP_Post ? $post : null;
    }

    public function get(): \WP_Post
    {
        return $this->find() ?? throw new \RuntimeException(sprintf('"%s" does not exist.', $this->name()));
    }
}
