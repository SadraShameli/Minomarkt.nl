<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Helpers\WcNotices;

enum AccountDetailsError: string
{
    case InvalidEmail = 'Please provide a valid email address.';
    case RegisteredEmail = 'This email address is already registered.';
    case IncompletePasswords = 'Please fill out all password fields.';
    case MissingCurrentPassword = 'Please enter your current password.';
    case IncorrectCurrentPassword = 'Your current password is incorrect.';
    case MissingConfirmation = 'Please re-enter your password.';
    case DifferentPasswords = 'New passwords do not match.';

    private function field(): string
    {
        return match ($this) {
            self::InvalidEmail, self::RegisteredEmail => 'account_email',
            self::IncompletePasswords => 'password_1',
            self::MissingCurrentPassword, self::IncorrectCurrentPassword => 'password_current',
            self::MissingConfirmation, self::DifferentPasswords => 'password_2',
        };
    }

    /**
     * @return array<string, string>
     */
    public static function byField(): array
    {
        $errors = [];
        foreach (WcNotices::errors() as $error) {
            $field = $error->field !== '' ? $error->field : self::fromMessage($error->message)?->field();
            if ($field !== null) {
                $errors[$field] ??= $error->message;
            }
        }

        return $errors;
    }

    private static function fromMessage(string $message): ?self
    {
        return array_find(self::cases(), static fn (self $error): bool => __($error->value, 'woocommerce') === $message);
    }
}
