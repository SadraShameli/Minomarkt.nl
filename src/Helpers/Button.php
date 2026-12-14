<?php

declare(strict_types=1);

namespace App\Helpers;

final readonly class Button
{
    public function __construct(
        public string $title,
        public string $url,
        public ButtonType $type = ButtonType::Primary,
        public ?SvgIcon $iconAfter = SvgIcon::ArrowRight,
        public string $target = '',
    ) {
    }

    /**
     * @return array{link: array{title: string, url: string, target: string}, type: string, icon_after: string}
     */
    public function toContext(): array
    {
        return [
            'link' => ['title' => $this->title, 'url' => $this->url, 'target' => $this->target],
            'type' => $this->type->value,
            'icon_after' => $this->iconAfter->value ?? '',
        ];
    }
}
