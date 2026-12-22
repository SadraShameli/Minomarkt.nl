<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Core\RateLimit\RateLimitScope;
use App\Helpers\WcNotices;

enum AuthField: string
{
    case Credentials = 'credentials';
    case Email = 'email';
    case PasswordConfirmation = 'confirm_password';
    case Identifier = 'user_login';
    case NewPasswordConfirmation = 'password_2';

    public static function rejected(): ?self
    {
        if (wc_notice_count('error') === 0 || self::isRateLimited()) {
            return null;
        }

        return match (true) {
            isset($_POST['login']) => self::Credentials,
            isset($_POST['register']) => self::hasMatchingPasswords() ? self::Email : self::PasswordConfirmation,
            isset($_POST['password_2']) => self::NewPasswordConfirmation,
            isset($_POST['user_login']) => self::Identifier,
            default => null,
        };
    }

    private static function isRateLimited(): bool
    {
        return array_any(
            [RateLimitScope::LoginIp, RateLimitScope::RegisterIp, RateLimitScope::LostPasswordIp],
            static fn (RateLimitScope $scope): bool => WcNotices::hasError($scope->message()),
        );
    }

    private static function hasMatchingPasswords(): bool
    {
        $password = $_POST['password'] ?? '';

        return $password !== '' && $password === ($_POST['confirm_password'] ?? '');
    }
}
