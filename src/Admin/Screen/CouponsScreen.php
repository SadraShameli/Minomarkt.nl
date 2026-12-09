<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\Coupon\CouponDeactivateInput;
use App\Admin\Actor\AdminRole;
use App\ThirdParty\Woo\CouponManager;
use App\ThirdParty\Woo\CouponSummary;

final class CouponsScreen extends AbstractMenuScreen
{
    private const ACTIVE = 'active';

    private const DETAIL_PREFIX = 'coupon.';

    private const ADMIN_LIST_PATH = 'edit.php?post_type=shop_coupon';

    private const MAX_LABEL_LENGTH = 60;

    public function __construct(private readonly CouponManager $coupons)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Coupons;
    }

    public function minRole(): AdminRole
    {
        return AdminRole::Owner;
    }

    public function build(ScreenRequest $request): Screen
    {
        $now = self::now();
        if (str_starts_with($request->argument, self::DETAIL_PREFIX)) {
            [$id, $filter] = array_pad(explode('.', substr($request->argument, strlen(self::DETAIL_PREFIX)), 2), 2, '');

            return $this->detail($request, $now, ctype_digit($id) ? (int) $id : 0, $filter === self::ACTIVE);
        }

        $active = $request->argument === self::ACTIVE;
        $argument = $active ? self::ACTIVE : '';
        $slice = PageSlice::of($this->coupons->browse($active ? $now : null), $request->page);
        $options = array_map(fn (CouponSummary $coupon): SelectOption => new SelectOption(
            PlainText::truncate(($coupon->isActive($now) ? Icon::Coupon : Icon::Off)->label($coupon->code), self::MAX_LABEL_LENGTH),
            ButtonTarget::navigate($this->route(), self::DETAIL_PREFIX . $coupon->id . '.' . $argument, $slice->page),
        ), $slice->items);
        $lines = $slice->items === []
            ? [self::emptyLine($active ? __('Er zijn geen actieve kortingscodes.', 'minomarkt') : __('Er zijn nog geen kortingscodes.', 'minomarkt'), Icon::Coupon)]
            : array_map(static fn (CouponSummary $coupon): ScreenLine => CouponLines::forSummary($coupon, $now), $slice->items);

        return $this->menu(
            Icon::Coupon,
            __('Kortingscodes', 'minomarkt'),
            [new ScreenSection($active ? __('Actieve codes', 'minomarkt') : __('Alle codes', 'minomarkt'), $lines)],
            [
                new ButtonRow([Button::navigate($active ? __('Toon alle codes', 'minomarkt') : __('Toon actieve codes', 'minomarkt'), $this->route(), $active ? '' : self::ACTIVE)]),
                new ButtonRow([
                    Button::action(Icon::Add->label(__('Nieuwe kortingscode', 'minomarkt')), AdminActionKey::CouponCreate, '', ButtonTone::Primary),
                    Button::url(Icon::Link->label(__('wp-admin', 'minomarkt')), admin_url(self::ADMIN_LIST_PATH)),
                ]),
            ],
            $this->refreshRow($request, ScreenRoute::Admin, $argument),
            $slice->pagination($this->route(), $argument),
            select: $options !== [] ? new ScreenSelect(__('Kies een kortingscode', 'minomarkt'), $options) : null,
        );
    }

    private function detail(ScreenRequest $request, \DateTimeImmutable $now, int $id, bool $active): Screen
    {
        $navigation = new ButtonRow([
            Button::navigate(__('‹ Terug naar kortingscodes', 'minomarkt'), $this->route(), $active ? self::ACTIVE : '', $request->page),
            Button::navigate(Icon::Refresh->label(__('Vernieuwen', 'minomarkt')), $this->route(), $request->argument, $request->page),
        ]);
        $coupon = $this->coupons->findById($id);
        if ($coupon === null) {
            return $this->menu(Icon::Coupon, __('Kortingscode', 'minomarkt'), [new ScreenSection(null, [
                self::emptyLine(__('Deze kortingscode is niet meer beschikbaar.', 'minomarkt')),
            ])], [], $navigation);
        }

        $rows = [];
        if ($coupon->code !== '' && mb_strlen($coupon->code) <= CouponDeactivateInput::MAX_CODE_LENGTH) {
            $buttons = [Button::copyText(Icon::Copy->label(__('Kopieer code', 'minomarkt')), $coupon->code)];
            if ($this->coupons->canDeactivate($coupon, $now)) {
                $buttons[] = Button::action(__('Schakel uit', 'minomarkt'), AdminActionKey::CouponDeactivate, new CouponDeactivateInput($coupon->id, $coupon->code)->argument());
            }

            $rows[] = new ButtonRow($buttons);
        }

        return $this->menu(
            Icon::Coupon,
            __('Kortingscode', 'minomarkt'),
            [new ScreenSection(null, [CouponLines::forSummary($coupon, $now)])],
            $rows,
            $navigation,
        );
    }
}
