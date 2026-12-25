<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

final readonly class PhotoAltText implements TextPlace
{
    private const string ALT = '_wp_attachment_image_alt';

    public function __construct(
        private KnownPost $post,
        private string $photoKey,
    ) {
    }

    public function label(): string
    {
        return $this->post->name() . ' ' . $this->photoKey . ' alt';
    }

    public function read(): ?string
    {
        $photo = $this->photo();
        $text = $photo > 0 ? get_post_meta($photo, self::ALT, true) : null;

        return is_string($text) ? $text : null;
    }

    public function write(string $text): void
    {
        if (update_post_meta($this->photo(), self::ALT, wp_slash($text)) === false) {
            throw new \RuntimeException(sprintf('"%s" was not saved.', $this->label()));
        }
    }

    private function photo(): int
    {
        $post = $this->post->find();
        $photo = $post === null ? 0 : get_post_meta($post->ID, $this->photoKey, true);

        return is_numeric($photo) ? (int) $photo : 0;
    }
}
