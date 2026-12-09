<?php

declare(strict_types=1);

namespace App\Admin\Action;

final readonly class SalesRangeInput implements AdminActionInput, AdminActionOutcome
{
    public function __construct(public \DateTimeImmutable $from, public \DateTimeImmutable $through)
    {
        if ($through < $from) {
            throw InvalidAdminActionInput::forField(AdminActionKey::SalesRange, 'through', __('Kies een einddatum op of na de begindatum', 'minomarkt'));
        }
    }

    public static function parse(string $from, string $through): self
    {
        $start = DateArgument::date($from);
        $end = DateArgument::date($through);
        if ($start === null || $end === null) {
            throw InvalidAdminActionInput::forField(AdminActionKey::SalesRange, $start === null ? 'from' : 'through', __('Kies een geldige datum', 'minomarkt'));
        }

        return new self($start, $end);
    }

    public function argument(): string
    {
        return implode('.', $this->jsonSerialize());
    }

    /** @return array{from: string, through: string} */
    public function jsonSerialize(): array
    {
        return ['from' => $this->from->format('Y-m-d'), 'through' => $this->through->format('Y-m-d')];
    }

    /** @return array{from: string, through: string} */
    public function auditFields(): array
    {
        return $this->jsonSerialize();
    }
}
