# Firebase Authentication rejects password reset template and action URL updates

Archived December 30. The team chose the default Firebase flow. Do not send.

Hello Firebase Support,

We’re trying to update the password reset email and account action URL for
Lastrep, Firebase project `lastrep-ebac5`. The existing default reset flow
works. We want to keep Firebase Authentication and its built-in email delivery.

On December 30, 2026, the Identity Toolkit Admin v2 API returned HTTP 400
`EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED` for a PATCH to
`/admin/v2/projects/lastrep-ebac5/config`. The same error occurred when
we submitted each of these update masks separately.

- `notification.sendEmail.callbackUri`
- `notification.sendEmail.resetPasswordTemplate`

The requested URL is https://lastrep.web.app/account-action.html on our
Firebase Hosting site. It handles password resets and forwards other email
actions to the original Firebase handler. We verified the page is live.
Reading the project configuration still shows the default action URL and
unchanged template.

Could you identify what is preventing these updates and help us enable
them? Please let us know whether the project needs additional verification
or a configuration change.

Thank you,
The Lastrep team
