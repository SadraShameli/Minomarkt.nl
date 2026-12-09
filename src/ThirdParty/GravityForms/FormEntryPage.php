<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

final readonly class FormEntryPage
{
    public const PER_PAGE = 4;

    /**
     * @param list<FormSubmission> $entries
     */
    public function __construct(public array $entries, public int $page, public int $total)
    {
    }

    public function totalPages(): int
    {
        return max(1, (int) ceil($this->total / self::PER_PAGE));
    }
}
