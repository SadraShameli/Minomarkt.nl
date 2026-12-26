# Checklist P05: Looked at by hand

**Purpose**: What a program cannot judge for SC-013. The rest stands in `shop/tests/e2e/design-base/accessibility.spec.ts` and runs by itself. | **Feature**: [../spec.md](../spec.md)

Walk with VoiceOver in Safari on a Mac and an iPhone, and with NVDA in Firefox on Windows, over `/onderdelen/` and then over each of the 14 flows. Write each fault down with page, part and screen reader.

- [ ] HAND001 Names, roles and states are read out in Dutch and in a sensible order [plan, Names]
- [ ] HAND002 A message is read out once when it comes, and does not take the focus [spec, story 4]
- [ ] HAND003 An opened panel, menu or window says its name, and the reader does not leave it for the page behind [spec, stories 2 and 4]
- [ ] HAND004 A mistake in a form is read out together with its field [plan, Field in view]
- [ ] HAND005 Every state that has a colour also has a mark or a word: chosen, off, sold out, mistake [plan, Colour 1.4.1]
- [ ] HAND006 Photos have a text that says what matters, and drawings are passed over [plan, Names]
- [ ] HAND007 On a phone with the keyboard open, a field with a mistake stands between header, order bar and keyboard [plan, Field in view]
- [ ] HAND008 Every row can be moved without dragging, also with the screen reader on [plan, Drag 2.5.7]
