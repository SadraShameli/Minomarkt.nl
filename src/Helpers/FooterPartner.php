<?php

declare(strict_types=1);

namespace App\Helpers;

use Timber\Timber;

final readonly class FooterPartner
{
    /** @var list<string> */
    private const array FILLED_LOGOS = ['DHL'];

    private function __construct(
        public string $title,
        public string $image,
        public string $url,
        public bool $filled,
    ) {
    }

    public static function fromId(int $id): ?self
    {
        $image = Timber::get_image(get_field('image', $id));
        $source = $image?->src() ?? '';
        if ($source === '') {
            return null;
        }

        $link = get_field('link', $id);
        $url = is_array($link) ? ($link['url'] ?? '') : '';
        $title = HtmlText::plain(get_the_title($id));

        return new self($title, $source, is_string($url) ? $url : '', in_array($title, self::FILLED_LOGOS, true));
    }
}
