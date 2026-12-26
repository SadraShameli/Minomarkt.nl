# Checklist P20: Privacy and Refusing

**Purpose**: checks whether the spec and plan are complete and clear about personal data and refusing. It does not check code.
**Feature**: [spec.md](../spec.md) | **For**: a reviewer who did not write this part

- [ ] CHK001 Is it clear for each mail why the person may get it? [C21, FR-063]
- [ ] CHK002 Is stopping possible with one click, and does opening a link alone change nothing?
- [ ] CHK003 Do refusals from the old shop count, and do old stop links work? [FR-074]
- [ ] CHK004 Does a refusal stop only what the person refuses, so order mail goes on?
- [ ] CHK005 Is it ruled out that a mail has data of another person, a staff note or a secret address?
- [ ] CHK006 Is it clear how the last mail to an erased person goes out without keeping the address? [FR-030]
- [ ] CHK007 Can the test command never reach a customer? [FR-086]
- [ ] CHK008 Does no link hold an email address, name or phone number? [FR-060]
- [ ] CHK009 Does a sign-in mail say nothing about whether another address has an account?
