<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\ThirdParty\GravityForms\FormEntryFilter;
use App\ThirdParty\GravityForms\FormEntryQuery;
use App\ThirdParty\GravityForms\FormEntryStatus;

final readonly class FormsView
{
    private const SEPARATOR = '.';

    public function __construct(
        public FormEntryStatus $status = FormEntryStatus::Active,
        public int $days = FormEntryQuery::DEFAULT_DAYS,
        public FormEntryFilter $filter = FormEntryFilter::All,
    ) {
    }

    public static function fromArgument(string $argument): self
    {
        if (ctype_digit($argument)) {
            return new self(days: FormEntryQuery::clampDays((int) $argument));
        }

        $parts = explode(self::SEPARATOR, $argument, 3);
        $status = FormEntryStatus::tryFrom($parts[0]);
        $days = $parts[1] ?? '';
        $filter = FormEntryFilter::tryFrom($parts[2] ?? FormEntryFilter::All->value);

        return $status !== null && ctype_digit($days) && $filter !== null
            ? new self($status, FormEntryQuery::clampDays((int) $days), $filter)
            : new self();
    }

    public function argument(): string
    {
        return implode(self::SEPARATOR, [$this->status->value, $this->days, $this->filter->value]);
    }
}
