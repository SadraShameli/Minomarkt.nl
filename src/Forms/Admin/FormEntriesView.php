<?php

declare(strict_types=1);

namespace App\Forms\Admin;

use App\Forms\FormEntryFilter;
use App\Forms\FormEntryStatus;

enum FormEntriesView: string
{
    case Inbox = 'inbox';
    case Unread = 'ongelezen';
    case Handled = 'afgehandeld';
    case Doubtful = 'te-controleren';
    case Spam = 'spam';
    case Trash = 'prullenbak';

    public static function requested(): self
    {
        $view = $_GET[FormEntriesPage::VIEW] ?? null;

        return is_string($view) ? self::tryFrom($view) ?? self::Inbox : self::Inbox;
    }

    public function label(): string
    {
        return match ($this) {
            self::Unread, self::Handled => $this->filter()->label(),
            default => $this->status()->label(),
        };
    }

    public function status(): FormEntryStatus
    {
        return match ($this) {
            self::Doubtful => FormEntryStatus::Doubtful,
            self::Spam => FormEntryStatus::Spam,
            self::Trash => FormEntryStatus::Trash,
            default => FormEntryStatus::Active,
        };
    }

    public function filter(): FormEntryFilter
    {
        return match ($this) {
            self::Unread => FormEntryFilter::Unread,
            self::Handled => FormEntryFilter::Handled,
            default => FormEntryFilter::All,
        };
    }
}
