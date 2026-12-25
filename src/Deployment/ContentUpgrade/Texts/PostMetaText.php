<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

final readonly class PostMetaText implements TextPlace
{
    public function __construct(
        private KnownPost $post,
        private string $key,
    ) {
    }

    public function label(): string
    {
        return $this->post->name() . ' ' . $this->key;
    }

    public function read(): ?string
    {
        $post = $this->post->find();
        $text = $post === null ? null : get_post_meta($post->ID, $this->key, true);

        return is_string($text) ? $text : null;
    }

    public function write(string $text): void
    {
        if (update_post_meta($this->post->get()->ID, $this->key, wp_slash($text)) === false) {
            throw new \RuntimeException(sprintf('"%s" was not saved.', $this->label()));
        }
    }
}
