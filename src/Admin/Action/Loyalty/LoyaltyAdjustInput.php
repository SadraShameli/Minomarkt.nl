<?php

declare(strict_types=1);

namespace App\Admin\Action\Loyalty;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Interaction\FormSubmission;
use App\Admin\Interaction\LoyaltyAdjustChatForm;
use App\Customer\Points\PointsAdjustment;

final readonly class LoyaltyAdjustInput implements AdminActionInput
{
    public const CUSTOMER_FIELD = 'customer';

    private const POINTS_PATTERN = '/^[+-]?\d{1,6}$/';

    public string $reason;

    public function __construct(
        public int $userId,
        public int $delta,
        string $reason,
        public string $reference,
    ) {
        if ($userId <= 0) {
            throw InvalidAdminActionInput::forField(AdminActionKey::LoyaltyAdjust, self::CUSTOMER_FIELD, __('Ik kan deze klant niet vinden. Zoek de klant opnieuw op met /klant', 'minomarkt'));
        }

        if (!PointsAdjustment::isValidDelta($delta)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::LoyaltyAdjust, LoyaltyAdjustChatForm::POINTS, sprintf(__('Vul een getal tussen -%1$d en %1$d in. Het aantal mag niet 0 zijn', 'minomarkt'), PointsAdjustment::MAX_POINTS));
        }

        $reason = mb_substr(trim((string) preg_replace('/\s+/u', ' ', $reason)), 0, PointsAdjustment::MAX_REASON_LENGTH);
        if ($reason === '') {
            throw InvalidAdminActionInput::forField(AdminActionKey::LoyaltyAdjust, LoyaltyAdjustChatForm::REASON, __('Beschrijf kort waarom je de punten aanpast', 'minomarkt'));
        }

        if (!PointsAdjustment::isValidReference($reference)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::LoyaltyAdjust, 'reference');
        }

        $this->reason = $reason;
    }

    public static function fromParts(int $userId, string $points, string $reason, ?string $reference = null): self
    {
        $points = trim($points);
        if (preg_match(self::POINTS_PATTERN, $points) !== 1) {
            throw InvalidAdminActionInput::forField(AdminActionKey::LoyaltyAdjust, LoyaltyAdjustChatForm::POINTS, __('Vul een heel getal in, bijvoorbeeld 50 of -20', 'minomarkt'));
        }

        return new self($userId, (int) $points, $reason, $reference ?? PointsAdjustment::newReference());
    }

    public static function fromForm(FormSubmission $submission): self
    {
        return self::fromParts(
            ctype_digit($submission->context) ? (int) $submission->context : 0,
            $submission->value(LoyaltyAdjustChatForm::POINTS),
            $submission->value(LoyaltyAdjustChatForm::REASON),
        );
    }

    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $userId = $data['userId'] ?? null;
        $delta = $data['delta'] ?? null;
        $reason = $data['reason'] ?? null;
        $reference = $data['reference'] ?? null;

        if (!is_int($userId) || !is_int($delta) || !is_string($reason) || !is_string($reference)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::LoyaltyAdjust, 'input');
        }

        return new self($userId, $delta, $reason, $reference);
    }

    public function adjustment(): PointsAdjustment
    {
        return new PointsAdjustment($this->userId, $this->delta, $this->reason, $this->reference);
    }

    public function signedDelta(): string
    {
        return sprintf('%+d', $this->delta);
    }

    /**
     * @return array{userId: int, delta: int, reason: string, reference: string}
     */
    public function jsonSerialize(): array
    {
        return [
            'userId' => $this->userId,
            'delta' => $this->delta,
            'reason' => $this->reason,
            'reference' => $this->reference,
        ];
    }
}
