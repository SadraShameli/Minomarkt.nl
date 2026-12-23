<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\Core\Bootable;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;

final class GravityForms implements Bootable
{
    public const string FLOOD_FLAG = 'minoFloodLimited';

    public function boot(): void
    {
        if (!class_exists(\GFAPI::class)) {
            return;
        }

        add_filter('gform_validation', [$this, 'limitFlood'], 10, 2);
        add_action('gform_after_submission', [new FormSubmissionNotifier(), 'onAfterSubmission'], 10, 2);
    }

    /**
     * @param array<string, mixed> $result
     * @return array<string, mixed>
     */
    public function limitFlood(array $result, string $context = ''): array
    {
        $form = $result['form'] ?? null;
        if (empty($result['is_valid']) || $context === 'api-validate' || !is_array($form)) {
            return $result;
        }

        $formId = (int) rgar($form, 'id');

        if (!$this->isFlooded($formId)) {
            return $result;
        }

        $form[self::FLOOD_FLAG] = true;
        $result['form'] = $form;
        $result['is_valid'] = false;

        return $result;
    }

    private function isFlooded(int $formId): bool
    {
        if (absint($_POST['gform_target_page_number_' . $formId] ?? 0) !== 0) {
            return false;
        }

        return FixedWindowLimiter::tooManyRequests(
            RateLimitScope::GravityFormFlood,
            ClientAddress::forRateLimiting() . '_' . $formId,
        );
    }
}
