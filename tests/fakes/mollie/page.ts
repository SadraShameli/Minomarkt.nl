import { amountText } from '@minomarkt/shared/amounts';

import { html, type Markup, showPage } from '../page.ts';
import {
    type Chargeback,
    type Message,
    type MollieStore,
    type Payment,
    PaymentChoice,
    PaymentMethod,
    PaymentStatus,
    type Refund,
    RefundAnswer,
    RefundStatus,
    type Refusal,
} from './store.ts';

const WARNING = 'NIET ECHT: dit is geen Mollie, er wordt niets betaald';

export const PageAction = {
    Silence: 'silence',
    Speak: 'speak',
    RefundAnswer: 'refund_answer',
    Refund: 'refund',
    FinishRefund: 'finish_refund',
    FailRefund: 'fail_refund',
    ChargeBack: 'charge_back',
    ReverseChargeback: 'reverse_chargeback',
    RepeatMessage: 'repeat_message',
} as const;
export type PageAction = (typeof PageAction)[keyof typeof PageAction];

const STATUS_NAMES = {
    [PaymentStatus.Open]: 'Open',
    [PaymentStatus.Pending]: 'Onderweg',
    [PaymentStatus.Paid]: 'Betaald',
    [PaymentStatus.Failed]: 'Mislukt',
    [PaymentStatus.Canceled]: 'Geannuleerd',
    [PaymentStatus.Expired]: 'Verlopen',
} as const satisfies Record<PaymentStatus, string>;

const REFUND_NAMES = {
    [RefundStatus.Queued]: 'In de wachtrij',
    [RefundStatus.Pending]: 'Onderweg',
    [RefundStatus.Refunded]: 'Teruggestort',
    [RefundStatus.Failed]: 'Mislukt',
} as const satisfies Record<RefundStatus, string>;

const METHOD_NAMES = {
    [PaymentMethod.Ideal]: 'iDEAL',
    [PaymentMethod.Card]: 'Kaart',
    [PaymentMethod.ApplePay]: 'Apple Pay',
    [PaymentMethod.Bancontact]: 'Bancontact',
    [PaymentMethod.PayPal]: 'PayPal',
} as const satisfies Record<PaymentMethod, string>;

const CHOICES = {
    [PaymentChoice.Paid]: 'Betaald',
    [PaymentChoice.Failed]: 'Mislukt',
    [PaymentChoice.Expired]: 'Verlopen',
    [PaymentChoice.Canceled]: 'Geannuleerd',
    [PaymentChoice.Late]: 'Te laat',
    [PaymentChoice.Double]: 'Dubbel gemeld',
    [PaymentChoice.NoAnswer]: 'Geen antwoord',
} as const satisfies Record<PaymentChoice, string>;

const REFUND_ANSWERS = {
    [RefundAnswer.Accept]: 'Terugbetalen lukt',
    [RefundAnswer.Refuse]: 'Terugbetalen weigeren',
    [RefundAnswer.Queue]: 'Terugbetalen in de wachtrij',
    [RefundAnswer.NoAnswer]: 'Terugbetalen lukt, maar zonder antwoord',
} as const satisfies Record<RefundAnswer, string>;

const moments = new Intl.DateTimeFormat('nl-NL', {
    dateStyle: 'short',
    timeStyle: 'medium',
    timeZone: 'Europe/Amsterdam',
});

function showMoment(moment: string): string {
    return moments.format(new Date(moment));
}

function button(
    address: string,
    action: PageAction,
    name: string,
    id: string | null = null,
): Markup {
    return html`<form method="post" action="${address}">
        ${id && html`<input type="hidden" name="id" value="${id}" />`}
        <button name="action" value="${action}">${name}</button>
    </form>`;
}

function amountForm(
    address: string,
    action: PageAction,
    name: string,
    cents: number,
): Markup {
    return html`<form method="post" action="${address}">
        <input
            name="amount"
            inputmode="decimal"
            required
            aria-label="Bedrag voor: ${name}"
            value="${(cents / 100).toFixed(2).replace('.', ',')}"
        />
        <button name="action" value="${action}">${name}</button>
    </form>`;
}

function choices(payment: Payment): Markup {
    return html`<h2>Wat gebeurt er met deze betaling?</h2>
        <form method="post" action="/pay/${payment.id}">
            ${Object.entries(CHOICES).map(
                ([choice, name]) =>
                    html`<button name="choice" value="${choice}">
                        ${name}
                    </button>`,
            )}
        </form>
        <ul>
            <li>
                Te laat: de betaling blijft onderweg en de winkel kan haar niet
                sluiten. Open deze pagina later opnieuw en kies Betaald.
            </li>
            <li>Dubbel gemeld: betaald, en het bericht komt twee keer.</li>
            <li>
                Geen antwoord: er komt geen bericht, en vragen van de winkel
                over deze betaling blijven zonder antwoord.
            </li>
        </ul>`;
}

function refundRow(address: string, refund: Refund): Markup {
    return html`<tr>
        <td>${refund.id}<br />${showMoment(refund.createdAt)}</td>
        <td>${amountText(refund.cents)}</td>
        <td>${REFUND_NAMES[refund.status]}</td>
        <td>
            ${
                refund.status === RefundStatus.Queued ||
                refund.status === RefundStatus.Pending
                    ? button(
                          address,
                          PageAction.FinishRefund,
                          'Teruggestort',
                          refund.id,
                      )
                    : null
            }
            ${
                refund.status === RefundStatus.Failed
                    ? null
                    : button(
                          address,
                          PageAction.FailRefund,
                          'Alsnog mislukt',
                          refund.id,
                      )
            }
        </td>
    </tr>`;
}

function chargebackRow(address: string, chargeback: Chargeback): Markup {
    return html`<tr>
        <td>${chargeback.id}<br />${showMoment(chargeback.createdAt)}</td>
        <td>${amountText(chargeback.cents)}</td>
        <td>
            ${
                chargeback.reversedAt
                    ? `Teruggedraaid op ${showMoment(chargeback.reversedAt)}`
                    : 'Teruggehaald door de bank'
            }
        </td>
        <td>
            ${
                chargeback.reversedAt
                    ? null
                    : button(
                          address,
                          PageAction.ReverseChargeback,
                          'Terugdraaien',
                          chargeback.id,
                      )
            }
        </td>
    </tr>`;
}

function messageRow(message: Message): Markup {
    return html`<tr>
        <td>${message.url}</td>
        <td>
            ${message.attempts.map(
                (attempt) =>
                    html`${showMoment(attempt.at)}: ${attempt.answer}<br />`,
            )}
            ${message.dueAt && `Volgende poging: ${showMoment(message.dueAt)}`}
        </td>
    </tr>`;
}

function refundAnswers(payment: Payment): Markup {
    return html`<form method="post" action="/pay/${payment.id}/actions">
        <select name="answer" aria-label="Antwoord op een terugbetaling">
            ${Object.entries(REFUND_ANSWERS).map(
                ([answer, name]) =>
                    html`<option
                        value="${answer}"
                        ${answer === payment.refundAnswer ? 'selected' : null}
                    >
                        ${name}
                    </option>`,
            )}
        </select>
        <button name="action" value="${PageAction.RefundAnswer}">
            Zo antwoorden aan de winkel
        </button>
    </form>`;
}

function moneyBack(store: MollieStore, payment: Payment): Markup {
    const address = `/pay/${payment.id}/actions`;
    const remaining = store.remainingCents(payment.id);
    return html`<h2>Terugbetalen</h2>
        <p>Nog terug te betalen: ${amountText(remaining)}</p>
        ${refundAnswers(payment)}
        ${amountForm(
            address,
            PageAction.Refund,
            'Terugbetalen buiten de winkel om',
            remaining,
        )}
        ${amountForm(
            address,
            PageAction.ChargeBack,
            'Door de bank laten terughalen',
            remaining,
        )}
        <table>
            ${store
                .refundsOf(payment.id)
                .map((refund) => refundRow(address, refund))}
            ${store
                .chargebacksOf(payment.id)
                .map((chargeback) => chargebackRow(address, chargeback))}
        </table>`;
}

export function showPayment(store: MollieStore, id: string): Response {
    const payment = store.payment(id);
    const address = `/pay/${id}/actions`;
    const isUnfinished =
        payment.status === PaymentStatus.Open ||
        payment.status === PaymentStatus.Pending;
    return showPage(
        `${payment.description}: ${amountText(payment.cents)}`,
        WARNING,
        html`<p>
                ${STATUS_NAMES[payment.status]},
                ${
                    payment.method
                        ? METHOD_NAMES[payment.method]
                        : 'nog geen betaalwijze'
                },
                ${id}
            </p>
            ${isUnfinished ? choices(payment) : null}
            ${isUnfinished ? refundAnswers(payment) : null}
            ${
                payment.status === PaymentStatus.Paid
                    ? moneyBack(store, payment)
                    : null
            }
            <h2>Antwoorden en berichten</h2>
            ${
                payment.silent
                    ? button(
                          address,
                          PageAction.Speak,
                          'Weer antwoorden over deze betaling',
                      )
                    : button(
                          address,
                          PageAction.Silence,
                          'Niet meer antwoorden over deze betaling',
                      )
            }
            ${button(
                address,
                PageAction.RepeatMessage,
                'Bericht opnieuw sturen',
            )}
            <table>
                ${store.messagesOf(id).map(messageRow)}
            </table>
            <p>
                <a href="${payment.redirectUrl}">Terug naar de winkel</a> of
                <a href="/">alle betalingen</a>
            </p>`,
    );
}

export function showOverview(store: MollieStore): Response {
    return showPage(
        'Nep-Mollie',
        WARNING,
        html`${
                store.silent
                    ? button(
                          '/',
                          PageAction.Speak,
                          'Mollie weer laten antwoorden',
                      )
                    : button(
                          '/',
                          PageAction.Silence,
                          'Mollie nergens op laten antwoorden',
                      )
            }
            <table>
                <tr>
                    <th>Betaling</th>
                    <th>Bedrag</th>
                    <th>Stand</th>
                    <th>Gemaakt</th>
                </tr>
                ${store.payments.map(
                    (payment) =>
                        html`<tr>
                            <td>
                                <a href="/pay/${payment.id}"
                                    >${payment.description}</a
                                >
                            </td>
                            <td>${amountText(payment.cents)}</td>
                            <td>${STATUS_NAMES[payment.status]}</td>
                            <td>${showMoment(payment.createdAt)}</td>
                        </tr>`,
                )}
            </table>`,
    );
}

export function showProblem(refusal: Refusal): Response {
    return showPage(
        'Dit kan niet',
        WARNING,
        html`<p>
                ${
                    refusal.status === 404
                        ? 'Deze betaling, terugbetaling of terughaling is er niet.'
                        : 'Kijk of de betaling nog in de juiste stand is, en of het bedrag klopt, zoals 5,50, en niet te hoog is.'
                }
            </p>
            <p><a href="/">Alle betalingen</a></p>`,
        refusal.status,
    );
}
