<?php

declare(strict_types=1);

namespace App\Forms;

final readonly class FormEntryCriteria
{
    /**
     * @param list<FormKind> $kinds
     */
    public function __construct(
        public array $kinds,
        public FormEntryStatus $status = FormEntryStatus::Active,
        public FormEntryFilter $filter = FormEntryFilter::All,
        public ?\DateTimeImmutable $since = null,
        public string $search = '',
        public int $page = 0,
        public int $perPage = FormEntryPage::PER_PAGE,
    ) {
    }
}
