<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

final readonly class SectionHeading
{
    public function __construct(
        public string $title,
        public string $description = '',
        public string $eyebrow = '',
    ) {
    }

    /**
     * @return array{title: string, description: string, eyebrow: string}
     */
    public function toArray(): array
    {
        return [
            'title' => $this->title,
            'description' => $this->description,
            'eyebrow' => $this->eyebrow,
        ];
    }
}
