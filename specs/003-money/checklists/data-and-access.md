# Checklist: Data, Privacy and Handing Over

- [ ] CHK001 Has every table and field of data-model.md a task, by its exact name? [T006 to T010]
- [ ] CHK002 Are the unique rules "while active" written per table? [T007, T008]
- [ ] CHK003 Is it clear which rows can never be changed or deleted, and who removes them after their period? [T008, T010]
- [ ] CHK004 Is personal data kept out of metadata at Medusa and at Mollie? [plan "Cart notes"; T035]
- [ ] CHK005 Do limits and refusals still work after erasing a person? [T013, `email_key`, `phone_key`]
- [ ] CHK006 Has every function of another part a path, so nobody waits in a circle? [plan "Functions of other parts that are called"]
- [ ] CHK007 Is it written for every workflow of workflows.md which part makes it? [workflows.md; plan "Who makes which workflow"]
- [ ] CHK008 Is the first set-up of the live shop described, not only that of the local one? [T012]
- [ ] CHK009 Are all examples invented: names, prices, codes and numbers? [carts.md]
- [ ] CHK010 Does no text hold a secret, address of a server or sales figure?
- [ ] CHK011 Is it clear which files other parts may not touch, and whom they ask? [plan "Files"]
- [ ] CHK013 Are the addresses in a coupon's condition stored encrypted, and what happens to them when a person is erased? [data-model.md "coupons"]
- [ ] CHK012 Does no task start a test, lint, format, type check, build or trial? [tasks.md]
