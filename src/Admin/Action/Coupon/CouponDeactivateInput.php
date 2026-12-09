<?php

declare(strict_types=1);

namespace App\Admin\Action\Coupon;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;

final readonly class CouponDeactivateInput implements AdminActionInput
{
    public const MAX_CODE_LENGTH = 256;

    private const SEPARATOR = '.';

    public function __construct(public int $couponId, public string $code)
    {
        if ($couponId < 1 || $code === '' || mb_strlen($code) > self::MAX_CODE_LENGTH) {
            throw InvalidAdminActionInput::forField(AdminActionKey::CouponDeactivate, 'coupon');
        }
    }

    public static function fromArgument(string $argument): self
    {
        [$id, $code] = array_pad(explode(self::SEPARATOR, $argument, 2), 2, '');
        if (!ctype_digit($id)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::CouponDeactivate, 'coupon');
        }

        return new self((int) $id, $code);
    }

    /** @param array<string, mixed> $data */
    public static function fromArray(array $data): self
    {
        $id = $data['couponId'] ?? null;
        $code = $data['code'] ?? null;
        if (!is_int($id) || !is_string($code)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::CouponDeactivate, 'coupon');
        }

        return new self($id, $code);
    }

    public function argument(): string
    {
        return $this->couponId . self::SEPARATOR . $this->code;
    }

    /** @return array{couponId: int, code: string} */
    public function jsonSerialize(): array
    {
        return ['couponId' => $this->couponId, 'code' => $this->code];
    }
}
