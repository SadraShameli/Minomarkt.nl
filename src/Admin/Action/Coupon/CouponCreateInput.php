<?php

declare(strict_types=1);

namespace App\Admin\Action\Coupon;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Interaction\CouponChatForm;
use App\Admin\Interaction\FormSubmission;
use App\ThirdParty\Woo\CouponManager;
use App\ThirdParty\Woo\CouponRequest;
use App\ThirdParty\Woo\CouponType;

final readonly class CouponCreateInput implements AdminActionInput
{
    private const DATE_FORMAT = 'Y-m-d';

    private const PERCENT_SUFFIX = '%';

    public string $code;

    public function __construct(
        string $code,
        public CouponType $type,
        public float $amount,
        public ?int $usageLimit,
        public ?\DateTimeImmutable $validUntil,
        public ?float $minimumSpend,
    ) {
        $this->code = CouponManager::normalizeCode($code);

        if (!CouponManager::isValidCode($this->code)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::CouponCreate, CouponChatForm::CODE, __('Kies een code van 3 tot 32 letters, cijfers, streepjes of underscores. Gebruik geen code die is gereserveerd voor Mino Punten', 'minomarkt'));
        }

        if (!$type->allows($amount)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::CouponCreate, CouponChatForm::DISCOUNT, $type === CouponType::Percentage
                ? __('Vul een percentage boven 0 en maximaal 100 in', 'minomarkt')
                : __('Vul een bedrag hoger dan 0 in', 'minomarkt'));
        }

        if (!CouponManager::isValidUsageLimit($usageLimit)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::CouponCreate, CouponChatForm::USAGE_LIMIT, __('Vul een heel getal van minstens 1 in, of sla dit veld over voor onbeperkt gebruik', 'minomarkt'));
        }

        if (!CouponManager::isValidMinimumSpend($minimumSpend)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::CouponCreate, CouponChatForm::MINIMUM_SPEND, __('Vul een bedrag hoger dan 0 in, of sla dit veld over als er geen minimum is', 'minomarkt'));
        }
    }

    public static function fromForm(FormSubmission $submission): self
    {
        $discount = $submission->value(CouponChatForm::DISCOUNT);
        $limit = $submission->value(CouponChatForm::USAGE_LIMIT);
        $minimum = $submission->value(CouponChatForm::MINIMUM_SPEND);
        $validUntil = self::date($submission->value(CouponChatForm::VALID_UNTIL));

        $today = (new \DateTimeImmutable('now', wp_timezone()))->setTime(0, 0);
        if ($validUntil !== null && $validUntil < $today) {
            throw InvalidAdminActionInput::forField(AdminActionKey::CouponCreate, CouponChatForm::VALID_UNTIL, __('Kies een einddatum van vandaag of later', 'minomarkt'));
        }

        return new self(
            code: $submission->value(CouponChatForm::CODE),
            type: str_ends_with($discount, self::PERCENT_SUFFIX) ? CouponType::Percentage : CouponType::Fixed,
            amount: (float) rtrim($discount, self::PERCENT_SUFFIX),
            usageLimit: $limit !== '' ? (int) $limit : null,
            validUntil: $validUntil,
            minimumSpend: $minimum !== '' ? (float) $minimum : null,
        );
    }

    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $code = $data['code'] ?? null;
        $type = CouponType::tryFrom((string) ($data['type'] ?? ''));
        $amount = $data['amount'] ?? null;
        $usageLimit = $data['usageLimit'] ?? null;
        $validUntil = $data['validUntil'] ?? null;
        $minimumSpend = $data['minimumSpend'] ?? null;

        if (
            !is_string($code)
            || $type === null
            || !is_numeric($amount)
            || ($usageLimit !== null && !is_int($usageLimit))
            || ($validUntil !== null && !is_string($validUntil))
            || ($minimumSpend !== null && !is_numeric($minimumSpend))
        ) {
            throw InvalidAdminActionInput::forField(AdminActionKey::CouponCreate, 'input');
        }

        return new self(
            code: $code,
            type: $type,
            amount: (float) $amount,
            usageLimit: $usageLimit,
            validUntil: $validUntil !== null ? self::date($validUntil) : null,
            minimumSpend: $minimumSpend !== null ? (float) $minimumSpend : null,
        );
    }

    public function request(string $description): CouponRequest
    {
        return new CouponRequest(
            code: $this->code,
            type: $this->type,
            amount: $this->amount,
            usageLimit: $this->usageLimit,
            expiresAt: $this->validUntil,
            minimumSpend: $this->minimumSpend,
            description: $description,
        );
    }

    /**
     * @return array{code: string, type: string, amount: string, usageLimit: int|null, validUntil: string|null, minimumSpend: string|null}
     */
    public function jsonSerialize(): array
    {
        return [
            'code' => $this->code,
            'type' => $this->type->value,
            'amount' => wc_format_decimal($this->amount),
            'usageLimit' => $this->usageLimit,
            'validUntil' => $this->validUntil?->format(self::DATE_FORMAT),
            'minimumSpend' => $this->minimumSpend !== null ? wc_format_decimal($this->minimumSpend) : null,
        ];
    }

    private static function date(string $value): ?\DateTimeImmutable
    {
        if ($value === '') {
            return null;
        }

        $date = \DateTimeImmutable::createFromFormat('!' . self::DATE_FORMAT, $value, wp_timezone());
        if (!$date instanceof \DateTimeImmutable) {
            throw InvalidAdminActionInput::forField(AdminActionKey::CouponCreate, CouponChatForm::VALID_UNTIL);
        }

        return $date;
    }
}
