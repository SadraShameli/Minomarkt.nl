<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Core\Feedback\FormReply;
use App\Core\RateLimit\RateLimitScope;
use App\Helpers\WcNoticeError;
use App\Helpers\WcNotices;

enum AuthField: string
{
    case Credentials = 'credentials';
    case Identifier = 'user_login';
    case NewPasswordConfirmation = 'password_2';

    public static function rejected(): ?self
    {
        if (wc_notice_count('error') === 0 || self::isRateLimited() || WcNotices::hasError(FormReply::expiredMessage())) {
            return null;
        }

        return match (true) {
            isset($_POST['login']) => self::Credentials,
            isset($_POST['password_2']) => self::NewPasswordConfirmation,
            isset($_POST['user_login']) => self::Identifier,
            default => null,
        };
    }

    public function takeError(): string
    {
        return WcNotices::takeFieldErrors(fn (WcNoticeError $error): string => $this->value)[$this->value] ?? '';
    }

    private static function isRateLimited(): bool
    {
        return array_any(
            [RateLimitScope::LoginIp, RateLimitScope::LostPasswordIp],
            static fn (RateLimitScope $scope): bool => WcNotices::hasError($scope->message()),
        );
    }
}
