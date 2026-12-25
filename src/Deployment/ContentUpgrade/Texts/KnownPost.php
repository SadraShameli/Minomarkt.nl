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

    public static function ofId(int $id): self
    {
        $post = $id > 0 ? get_post($id) : null;

        return $post instanceof \WP_Post ? new self($post->post_type, (string) get_page_uri($post)) : new self('', '');
    }

    public function name(): string
    {
        return $this->type . '/' . $this->slug;
    }

    public function find(): ?\WP_Post
    {
        $post = $this->slug === '' ? null : get_page_by_path($this->slug, OBJECT, $this->type);

        return $post instanceof \WP_Post ? $post : null;
    }

    public function get(): \WP_Post
    {
        return $this->find() ?? throw new \RuntimeException(sprintf('"%s" does not exist.', $this->name()));
    }
}
