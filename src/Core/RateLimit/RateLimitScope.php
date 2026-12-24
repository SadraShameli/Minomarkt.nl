<?php

declare(strict_types=1);

namespace App\Core\RateLimit;

enum RateLimitScope: string
{
    case AjaxNonce = 'ajax_nonce';
    case AjaxBundle = 'ajax_bundle';
    case AjaxCoupon = 'ajax_coupon';
    case AjaxCart = 'ajax_cart';
    case CheckoutSubmit = 'checkout_submit';
    case ProductReview = 'product_review';
    case SiteForm = 'site_form';
    case FormStart = 'form_start';
    case FormMailTotal = 'form_mail_total';
    case DoubtfulFormMail = 'doubtful_form_mail';
    case DoubtfulNewsletterEntry = 'doubtful_newsletter_entry';
    case FormReceipt = 'form_receipt';
    case LoginIp = 'login_ip';
    case LoginUser = 'login_user';
    case LostPasswordIp = 'lost_password_ip';
    case LostPasswordIdentifier = 'lost_password_identifier';
    case RegisterIp = 'register_ip';
    case GoogleSignInIp = 'google_signin_ip';
    case Reorder = 'reorder';
    case ReorderClick = 'reorder_click';
    case MagicLinkIp = 'magic_link_request';
    case MagicLinkEmail = 'magic_link_email';
    case EmailChange = 'email_change';
    case MagicLinkIpDay = 'magic_link_ip_day';
    case AccountMailTotal = 'account_mail_total';
    case StaffPasswordMail = 'staff_password_mail';
    case ChatWebhookVolume = 'chat_webhook';
    case ChatWebhookAuthFail = 'chat_webhook_authfail';
    case ProductOptions = 'product_options';
    case Postcode = 'postcode';
    case NewsletterWebhook = 'newsletter_webhook';
    case NewsletterInvite = 'newsletter_invite';
    case NewsletterInviteTotal = 'newsletter_invite_total';
    case PickupSlots = 'pickup_slots';
    case AdminInteraction = 'admin_interaction';
    case AdminPersonalData = 'admin_personal_data';
    case MeasuringRefusal = 'measuring_refusal';

    public function limit(): int
    {
        return match ($this) {
            self::AjaxNonce => 120,
            self::AjaxBundle => 60,
            self::AjaxCoupon => 30,
            self::AjaxCart => 300,
            self::CheckoutSubmit => 5,
            self::ProductReview => 5,
            self::SiteForm => 5,
            self::FormStart => 120,
            self::FormMailTotal => 30,
            self::DoubtfulFormMail => 10,
            self::DoubtfulNewsletterEntry => 20,
            self::FormReceipt => 1,
            self::LoginIp => 20,
            self::LoginUser => 5,
            self::LostPasswordIp => 5,
            self::LostPasswordIdentifier => 5,
            self::RegisterIp => 10,
            self::GoogleSignInIp => 20,
            self::Reorder => 30,
            self::ReorderClick => 1,
            self::MagicLinkIp => 10,
            self::MagicLinkEmail => 5,
            self::EmailChange => 5,
            self::MagicLinkIpDay => 10,
            self::AccountMailTotal => 30,
            self::StaffPasswordMail => 5,
            self::ChatWebhookVolume => 120,
            self::ChatWebhookAuthFail => 10,
            self::ProductOptions => 300,
            self::Postcode => 30,
            self::NewsletterWebhook => 60,
            self::NewsletterInvite => 3,
            self::NewsletterInviteTotal => 100,
            self::PickupSlots => 120,
            self::AdminInteraction => 10,
            self::AdminPersonalData => 20,
            self::MeasuringRefusal => 30,
        };
    }

    public function windowSeconds(): int
    {
        return match ($this) {
            self::AjaxNonce, self::AjaxBundle, self::AjaxCoupon, self::AjaxCart, self::FormStart => 10 * MINUTE_IN_SECONDS,
            self::CheckoutSubmit => 30 * MINUTE_IN_SECONDS,
            self::SiteForm, self::LoginIp, self::LoginUser, self::GoogleSignInIp => 15 * MINUTE_IN_SECONDS,
            self::ProductReview,
            self::LostPasswordIp,
            self::LostPasswordIdentifier,
            self::RegisterIp,
            self::Reorder,
            self::MagicLinkIp,
            self::MagicLinkEmail,
            self::ProductOptions,
            self::Postcode,
            self::MeasuringRefusal,
            self::PickupSlots => HOUR_IN_SECONDS,
            self::ChatWebhookVolume, self::AdminInteraction, self::AdminPersonalData => MINUTE_IN_SECONDS,
            self::ChatWebhookAuthFail => 5 * MINUTE_IN_SECONDS,
            self::NewsletterWebhook => MINUTE_IN_SECONDS,
            self::ReorderClick => 10,
            self::FormMailTotal, self::DoubtfulFormMail, self::DoubtfulNewsletterEntry, self::FormReceipt, self::EmailChange, self::MagicLinkIpDay, self::AccountMailTotal, self::StaffPasswordMail, self::NewsletterInvite, self::NewsletterInviteTotal => DAY_IN_SECONDS,
        };
    }

    public function failureMode(): RateLimitFailureMode
    {
        return match ($this) {
            self::LoginIp,
            self::LoginUser,
            self::LostPasswordIp,
            self::LostPasswordIdentifier,
            self::RegisterIp,
            self::GoogleSignInIp,
            self::MagicLinkIp,
            self::MagicLinkEmail,
            self::EmailChange,
            self::MagicLinkIpDay,
            self::AccountMailTotal,
            self::StaffPasswordMail,
            self::NewsletterInvite,
            self::NewsletterInviteTotal,
            self::ChatWebhookAuthFail,
            self::FormMailTotal,
            self::DoubtfulFormMail,
            self::FormReceipt,
            self::AdminInteraction,
            self::AdminPersonalData => RateLimitFailureMode::Closed,
            self::AjaxNonce,
            self::AjaxBundle,
            self::AjaxCoupon,
            self::AjaxCart,
            self::CheckoutSubmit,
            self::ProductReview,
            self::SiteForm,
            self::FormStart,
            self::DoubtfulNewsletterEntry,
            self::Reorder,
            self::ReorderClick,
            self::MeasuringRefusal,
            self::ChatWebhookVolume,
            self::ProductOptions,
            self::Postcode,
            self::NewsletterWebhook,
            self::PickupSlots => RateLimitFailureMode::Open,
        };
    }

    public function message(): string
    {
        return match ($this) {
            self::ProductReview => __('Je hebt het afgelopen uur al een paar beoordelingen geplaatst. Probeer het later opnieuw.', 'minomarkt'),
            self::SiteForm => sprintf(
                __('Je hebt dit formulier net al een paar keer verstuurd. Probeer het over %d minuten opnieuw.', 'minomarkt'),
                intdiv($this->windowSeconds(), MINUTE_IN_SECONDS),
            ),
            self::AccountMailTotal => __('We kunnen vandaag geen e-mails voor accounts versturen. Probeer het morgen opnieuw.', 'minomarkt'),
            self::LoginIp, self::LoginUser => __('Te veel inlogpogingen. Probeer het over een paar minuten opnieuw.', 'minomarkt'),
            default => __('Te veel aanvragen. Probeer het later opnieuw.', 'minomarkt'),
        };
    }
}
