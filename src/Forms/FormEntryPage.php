<?php

declare(strict_types=1);

namespace App\Forms;

final readonly class FormEntryPage
{
    public const int PER_PAGE = 4;

    /**
     * @param list<FormSubmission> $entries
     */
    public function __construct(public array $entries, public int $page, public int $total, private int $perPage = self::PER_PAGE)
    {
    }

    public function totalPages(): int
    {
        return max(1, (int) ceil($this->total / $this->perPage));
    }
}
