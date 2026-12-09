<?php

declare(strict_types=1);

namespace App\Core;

final readonly class VitePreload
{
    public function __construct(
        public string $rel,
        public string $href,
        public ?string $as = null,
        public ?string $type = null,
        public bool $crossorigin = false,
    ) {
    }

    public function tag(): string
    {
        $attributes = [
            'rel' => esc_attr($this->rel),
            'href' => esc_url($this->href),
        ];

        if ($this->as !== null) {
            $attributes['as'] = esc_attr($this->as);
        }

        if ($this->type !== null) {
            $attributes['type'] = esc_attr($this->type);
        }

        $html = '';
        foreach ($attributes as $name => $value) {
            $html .= sprintf(' %s="%s"', $name, $value);
        }

        return '<link' . $html . ($this->crossorigin ? ' crossorigin' : '') . '>';
    }
}
