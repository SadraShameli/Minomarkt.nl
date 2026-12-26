# Checklist: Cards and Alerts

**Purpose**: Are the card and every alert described without gaps? | **Created**: 2026-12-26 | **Spec**: [spec.md](../spec.md)

- [ ] CHK001 Has each of the 17 inventory lines at least one row, with the moment, topic, sound, text and buttons?
- [ ] CHK002 Does each alert name the order or dish, what happened and what to do (FR-038)?
- [ ] CHK003 Is "once per event" clear for events that can come back, such as sold out, overdue and a moved order?
- [ ] CHK004 Is said when a chat gets a new card and when only an existing one changes?
- [ ] CHK005 Does the card cover every order state of money-rules.md, also "cancel requested" and "not picked up"?
- [ ] CHK006 Is each outcome of money rule M3 covered by exactly one alert?
- [ ] CHK007 Is said what happens to a card or alert when Telegram is down, slow or asks to wait?
- [ ] CHK008 Is the one case in which a card can be posted twice named, with the reason?
- [ ] CHK009 Is the answer to a button of the old shop described for both of its forms?
- [ ] CHK010 Are topics, silent messages and chosen events per chat described?
- [ ] CHK011 Is said when an alert is no longer useful and is not sent?
- [ ] CHK012 Has every value of `AlertKind` a text for the chat, its own or the general one?
