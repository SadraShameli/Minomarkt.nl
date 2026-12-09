<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

final readonly class FooterOptions
{
    /**
     * @param array<string, mixed> $data
     */
    public function __construct(private array $data)
    {
    }

    public function newsletterFormId(): int
    {
        $value = $this->data['newsletter_form'] ?? null;

        return is_numeric($value) ? max(0, (int) $value) : 0;
    }
}
