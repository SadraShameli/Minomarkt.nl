<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

final readonly class PhotoFile implements ChoosyTextPlace
{
    private const string FILE = '_wp_attached_file';

    public function __construct(
        private KnownPost $post,
        private string $photoKey,
    ) {
    }

    public function label(): string
    {
        return $this->post->name() . ' ' . $this->photoKey;
    }

    public function read(): ?string
    {
        $post = $this->post->find();
        $photo = $post === null ? 0 : get_post_meta($post->ID, $this->photoKey, true);
        $file = is_numeric($photo) && (int) $photo > 0 ? get_post_meta((int) $photo, self::FILE, true) : null;

        return is_string($file) ? $file : null;
    }

    public function obstacleTo(string $text): ?string
    {
        return self::photoIn($text) === null ? sprintf(__('de foto "%s" staat niet in de mediabibliotheek, de oude foto blijft staan.', 'minomarkt'), $text) : null;
    }

    public function write(string $text): void
    {
        $photo = self::photoIn($text) ?? throw new \RuntimeException(sprintf('The photo "%s" does not exist.', $text));
        if (update_post_meta($this->post->get()->ID, $this->photoKey, $photo) === false) {
            throw new \RuntimeException(sprintf('"%s" was not saved.', $this->label()));
        }
    }

    private static function photoIn(string $file): ?int
    {
        $photos = get_posts([
            'fields' => 'ids',
            'meta_key' => self::FILE,
            'meta_value' => $file,
            'numberposts' => 1,
            'post_status' => 'inherit',
            'post_type' => 'attachment',
        ]);

        return $photos[0] ?? null;
    }
}
