<?php

declare(strict_types=1);

namespace App\Forms;

enum FormEntryOperation: string
{
    case Read = 'read';

    case Unread = 'unread';

    case Spam = 'spam';

    case Trash = 'trash';

    case Restore = 'restore';

    case Delete = 'delete';

    public function label(): string
    {
        return match ($this) {
            self::Read => __('Markeer als gelezen', 'minomarkt'),
            self::Unread => __('Markeer als ongelezen', 'minomarkt'),
            self::Spam => __('Markeer als spam', 'minomarkt'),
            self::Trash => __('Naar prullenbak', 'minomarkt'),
            self::Restore => __('Terug naar inbox', 'minomarkt'),
            self::Delete => __('Definitief verwijderen', 'minomarkt'),
        };
    }

    public function isAllowed(FormSubmission $entry): bool
    {
        return match ($this) {
            self::Read => !$entry->isRead && $entry->status === FormEntryStatus::Active,
            self::Unread => $entry->isRead && $entry->status === FormEntryStatus::Active,
            self::Spam => in_array($entry->status, [FormEntryStatus::Active, FormEntryStatus::Doubtful], true),
            self::Trash => $entry->status !== FormEntryStatus::Trash,
            self::Restore => $entry->status !== FormEntryStatus::Active,
            self::Delete => $entry->status === FormEntryStatus::Trash,
        };
    }

    public function column(): string
    {
        return match ($this) {
            self::Read, self::Unread => 'is_read',
            self::Spam, self::Trash, self::Restore => 'status',
            self::Delete => throw new \LogicException('Deleting an entry does not update a property.'),
        };
    }

    public function value(): int|string
    {
        return match ($this) {
            self::Read => 1,
            self::Unread => 0,
            self::Spam => FormEntryStatus::Spam->value,
            self::Trash => FormEntryStatus::Trash->value,
            self::Restore => FormEntryStatus::Active->value,
            self::Delete => throw new \LogicException('Deleting an entry does not update a property.'),
        };
    }

    public function matches(FormSubmission $entry): bool
    {
        return match ($this) {
            self::Read => $entry->isRead,
            self::Unread => !$entry->isRead,
            self::Spam => $entry->status === FormEntryStatus::Spam,
            self::Trash => $entry->status === FormEntryStatus::Trash,
            self::Restore => $entry->status === FormEntryStatus::Active,
            self::Delete => false,
        };
    }
}
