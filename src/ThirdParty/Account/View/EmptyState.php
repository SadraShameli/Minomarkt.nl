<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

final readonly class EmptyState
{
    public function __construct(
        public string $title,
        public string $text = '',
    ) {
    }

    /**
     * @return array{title: string, text: string}
     */
    public function toArray(): array
    {
        return [
            'title' => $this->title,
            'text' => $this->text,
        ];
    }
}
