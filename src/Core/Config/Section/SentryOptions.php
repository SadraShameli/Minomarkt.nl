<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

final readonly class SentryOptions
{
    /**
     * @param array<string, mixed> $data
     */
    public function __construct(private array $data)
    {
    }

    public function isEnabled(): bool
    {
        return !empty($this->data[SentryField::Enabled->value]);
    }

    public function phpDsn(): string
    {
        return (string) ($this->data[SentryField::PhpDsn->value] ?? '');
    }

    public function browserDsn(): string
    {
        $browserDsn = (string) ($this->data[SentryField::BrowserDsn->value] ?? '');

        if ($browserDsn === '') {
            return $this->phpDsn();
        }

        return $browserDsn;
    }

    public function environment(): string
    {
        return (string) ($this->data[SentryField::Environment->value] ?? '');
    }

    public function tracesSampleRate(): ?float
    {
        $value = $this->data[SentryField::TracesSampleRate->value] ?? null;

        return ($value !== null && $value !== '') ? (float) $value : null;
    }

    public function browserTracesSampleRate(): ?float
    {
        $value = $this->data[SentryField::BrowserTracesSampleRate->value] ?? null;

        return ($value !== null && $value !== '') ? (float) $value : null;
    }

    public function browserReplaysSessionRate(): ?float
    {
        $value = $this->data[SentryField::BrowserReplaysSessionRate->value] ?? null;

        return ($value !== null && $value !== '') ? (float) $value : null;
    }

    public function browserReplaysErrorRate(): ?float
    {
        $value = $this->data[SentryField::BrowserReplaysErrorRate->value] ?? null;

        return ($value !== null && $value !== '') ? (float) $value : null;
    }

    public function sendPii(): bool
    {
        return !empty($this->data[SentryField::SendPii->value]);
    }
}
