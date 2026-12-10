# Assistant connector staging

The original staging trial let ChatGPT read one selected Lastrep routine and propose
exercise removals or rest changes in a draft. The user reviews the result in
Workout → Review assistant draft, then saves it as a separate routine or
discards it. The staging test uses disposable accounts and synthetic routines.

The separate Firebase project is `lastrep-assistant-staging`. Its Firestore
database is in Seoul. The intended MCP endpoint is
`https://lastrep-assistant-staging.web.app/mcp`. Deploy with
`firebase.assistant-staging.json` and specify that project explicitly. The
staging deploy preflight accepts only that project. Use the default Firebase
configuration for the main app.

On December 2, 2026, the staging project, web app, database, and
email/password authentication were set up. Self-sign-up is disabled. The
rules were deployed to staging, and two disposable staging accounts signed
in with synthetic routines. The owner could read their routine and the other
account was denied. The browser consent flow and connector integration passed
locally, including access after restarting the service.

The hosted ChatGPT trial selected Upper A, removed Band Face Pull at revision 1,
and set dumbbell row rest to 90 seconds at revision 2. The Android staging dev
app displayed the draft and saved it as a new routine. Firestore confirmed the
original retained Band Face Pull and 120 seconds of row rest. A second account
was denied access to the draft. Disconnecting in Lastrep removed the grant,
and a fresh tool call in ChatGPT required reconnecting.

After the trial, Hosting was disabled, the staging function was removed and
the staging billing link was removed. Google Cloud confirmed that staging
billing is disabled and that production billing is active on its existing
account.

## Provider access for the first pilot

OpenAI documents full write support for privately connected custom MCP servers
on ChatGPT Business and Enterprise/Edu. It documents read and fetch access
for personal Pro accounts. The hosted development trial established what
worked on the account used for that trial. Public directory submission is a
separate release path. Verify draft writes on target consumer accounts before
listing personal ChatGPT plan support.
[Custom MCP in ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)
and [public plugin submission](https://developers.openai.com/plugins/deploy/submission)
describe the two paths.

Claude documents remote custom connectors on Free and paid plans. Free
accounts have one custom connector slot. Lastrep accepts Claude's published
OAuth identity and exact callback. Use **Use Claude’s published identity** in
the connector setup. The local test exercises both providers' OAuth requests
and the shared draft tools with Firebase emulators. A live Claude Free trial
used those emulators over temporary HTTPS. Claude removed Band Face Pull in
revision 1 and set dumbbell row rest to 90 seconds in revision 2. Each write
was explicitly approved. Firestore confirmed both revisions and the original
routine. After Lastrep revoked the grant, Claude required authentication for
a fresh read. The earlier hosted ChatGPT trial covered Android draft review
and saving.
[Claude custom connector setup](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
and [Claude’s public client metadata](https://claude.ai/oauth/mcp-oauth-client-metadata)
describe the client identity.

The consent page names the requesting provider. Lastrep keeps one active
assistant connection per account. Linking a second provider replaces the
current grant. The Claude connection screen uses **Disconnect Claude**.

The current Claude setup starts from **Workout → Draft with Claude → Set up
Claude**. Earlier staging builds used **Review assistant draft → Enable
assistant linking**. Starting setup records consent for the current disclosure
version. Lastrep checks that version when listing routines, approving and
exchanging OAuth codes, and accessing data with a grant.

## Verify locally

In one PowerShell terminal at the repo root:

```powershell
npm.cmd ci --prefix assistant-connector --ignore-scripts
npm.cmd --prefix functions run build
firebase.cmd emulators:start --config firebase.assistant-staging.json --project demo-lastrep-assistant-review --only auth,firestore
```

In a second terminal:

```powershell
$env:FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:19100'
$env:FIRESTORE_EMULATOR_HOST='127.0.0.1:18081'
npm.cmd --prefix assistant-connector test
```

The test creates disposable accounts, exercises OAuth and MCP over HTTP,
restarts the connector with the same database, checks account isolation, and
tests disconnect. It checks that client rules protect draft contents and allow
the owner to save or discard the draft. It exercises the existing
`deleteMyAccount` callable handler against the emulators, including a
deletion-in-progress retry, removal of account-linked code and token records,
and continued access for a second disposable account. The emulator-dependent
test skips when either emulator variable is missing.

## Staging setup

1. Confirm Firebase Authentication is configured for email/password and invite
   only disposable accounts. Admins enable the connector per account by
   setting `users/{uid}/assistantPilot/access.enabled` to `true`.
2. Confirm whether Blaze billing is enabled for this project. Set
   `ASSISTANT_FIREBASE_API_KEY` from the staging Web Firebase configuration and
   `ASSISTANT_OAUTH_FLOW_SECRET` in Secret Manager to a random 32-byte
   base64url string. Configure Firestore TTL on `expiresAt` in
   `assistantLinkCodes` and `assistantTokenIndex`. Validity is checked in every
   request even if TTL has yet to delete a document.
3. Deploy the staging function, rules and Hosting under the explicit staging
   project. Confirm OAuth discovery and the unauthenticated MCP challenge over
   HTTPS before adding the custom server in ChatGPT.
4. Enable assistant linking in Lastrep with a disposable staging account.
   Sign in to the connector. Select one
   synthetic routine, revise it in two messages, then save it in the staging
   dev app. Try access using a second account, restart the connector and try
   again, then disconnect via Lastrep and verify the old link is rejected.

The staging grant lets the connected provider read the chosen routine and write only its
pending draft. Linking again replaces the prior grant. The active token
expires after one hour and can be revoked through Lastrep or the OAuth
revocation endpoint. A disconnected user can still review their pending draft
in Lastrep. Personal exercise notes stay on the source routine. The server
checks the grant and account permission inside each routine or draft
transaction. Only digests of access tokens and authorization codes are stored.
The browser posts email/password directly to Firebase.

## Before using tester data

The routine drafting update adds two connection choices. **Start a new routine
draft** grants access to drafts created through that connection. **Share
selected routine** grants read access to one saved routine and lets the
assistant propose edits. New draft mode requires no saved routines. Selection
mode uses the selected routine version for broader edits. Both modes allow one
pending draft per account. Further edits use the draft ID and revision. Lastrep
can save the result as a separate routine without updating an existing routine
or any program assignments.

Claude can name a draft, add, remove, replace or reorder exercises, and change
sets, reps, weights, rest, tempo and set effort. Goals and context are supplied
by the user in Claude. The connector retains the one-hour grant and revocation
flow and has no program or nutrition tools. The routine tools and rep-range
fix are merged. Update the hosted connector before using the pilot with real
routines.

On December 2, Claude Free and the Android dev app used a temporary HTTPS
connector backed by local Firebase emulators. With **Start a new routine
draft**, Claude created QA Short Pull with two exercises. Android reviewed
and saved it under that name. After reconnecting with Upper A selected, Claude
read its current version and drafted QA Upper B with a replacement, an
addition, reordered exercises, and changed bench sets. Android showed those
changes and saved a separate copy. Firestore confirmed both saved routines
and the unchanged Upper A. The connection was revoked and the temporary
connector was removed from Claude.

In the owner walkthrough, Claude sent `8-12` as a set rep count in a new
routine. The shared plan parser originally rejected it. The connector now
accepts a range when creating a draft, adding or replacing an exercise, or
editing sets. It stores the range as a Normal, Top or Back-off target and uses
the lower bound as the starting rep count. Explicit whole counts and effort
targets carry through. The tool reports conflicting ranges for one group so
they can be corrected before the draft is saved.

The seven-exercise Upper 35 request was replayed through the local connector
as a single tool call. Android showed **Target 8–12 reps** with 8 in the set
rows and saved both the target and the starting counts. Firestore confirmed
the existing routine was unchanged. In a separate live Claude retry, the
same user prompt produced 18 sets with rep ranges across seven exercises.
The connector saved revision 1 with the ranges as targets, no failed draft
calls, and all weights blank. That test used the temporary connector backed
by local Firebase emulators.

The first pilot uses Claude and invited Lastrep accounts with an email and
password. The Android app requires `EXPO_PUBLIC_ASSISTANT_PILOT=1` at bundle
time, the production app ID, and the production Firebase project. In that
build, Workout and the direct review route require server-confirmed values of
`enabled: true` on both `assistantPilot/control` and
`users/{uid}/assistantPilot/access`. Clients can read the switch and their own
invitation. Admins manage both documents. The app offers to copy the connector
URL after linking is enabled. Accounts that only use Google sign-in need a
separate connector sign-in flow before they can participate.

The current Android flow starts at **Workout → Draft with Claude**, below **Create routine**.
The menu row shows when a draft is ready to review. **Set up Claude** enables
linking and asks whether to set up in the Claude app or in a browser. Each route
shows the appropriate controls, the connector link, and a first draft request
to send before returning to Lastrep. **Already see Lastrep in Claude?** skips the
instructions for adding the link. Back retraces the setup choices before leaving
the page. The hosted permission page asks what to share. If the five-minute
setup request expires, it directs the user back to Connect in their assistant.
After connecting, Lastrep shows an example for the permission granted. The
connection status includes the permission mode for an active grant and exposes
no routine identifiers. The pilot Android phone
showed the profile icon opening **Settings → Connectors → + → Add custom
connector**, and listed the existing Lastrep connector added on the web.
Opening the add screen on that account showed the one-connector limit for Claude
Free. A fresh installation still needs a Claude account with a free slot.
The Lastrep-hosted form shows two choices after sign-in. Starting a draft keeps
saved routines private.
Sharing uses a single routine selected by the user. Both use the same scoped
grant and explicit approval as previous versions.

Review with an unfamiliar user from **Workout**, using the on-screen wording
alone. Cover first-time setup in the Claude app, the browser fallback, a
connector already listed with no active grant, cancel and reconnect, a new
draft's revision and save, and editing one shared routine while preserving the
original. Record actual Claude and local fixture checks separately.

The draft screen listens for server-confirmed revisions on the signed-in
profile while the screen is focused. It surfaces incoming edits without a
manual refresh and checks connection status when the app returns to the
foreground. The optional expiry flag distinguishes an expired grant from
first-time setup. Saving still checks the revision in a transaction.

`firebase.assistant-pilot.json` isolates the connector in its own Functions
codebase and Hosting site on the existing `lastrep-ebac5` project. The hosted
endpoint is `https://lastrep-assistant-pilot.web.app/mcp`. Both deployment hooks require the exact
project and `LASTREP_ASSISTANT_PILOT_DEPLOY=1`. Use the production Web Firebase
API key and a separate OAuth flow secret in that Firebase project. The pilot
config does not deploy Firestore rules or the main account-deletion function.
Deploy the updated rules and account-deletion handler through the main config
before enabling the pilot. `firestore.indexes.json` now includes TTL for
`assistantLinkCodes.expiresAt` and `assistantTokenIndex.expiresAt`. Apply and
verify those policies in production before inviting accounts with real data.

Leave the global switch absent or off until the connector, app build, and
published disclosures are ready for testers. For the hosted QA check, set
`testUid` on `assistantPilot/control` to the disposable account's UID before
enabling the switch. An invitation for another UID cannot authorize access in
this mode. With this field set, only the disposable account can read the
control document. Verify consent, connection, draft review, disconnect, and
account deletion with synthetic records over the hosted endpoint. Toggle off
the invitation or global switch during the check and confirm further routine
and draft access is denied. Turn the switch off again after verification.
Turning a switch back on can restore unexpired grants. To revoke a specific connection,
disconnect before removing the invitation, or wait for its one-hour expiry
before restoring access. Pilot invitation and deployment remain separate steps.

On December 2, the dedicated Hosting site and connector were deployed to
`lastrep-ebac5`. The scoped Firestore rules and `deleteMyAccount` update were
also deployed. HTTPS discovery returned the expected origin, and anonymous
MCP access returned 401. A scripted OAuth client used Claude's published
identity with one disposable Firebase account and a synthetic routine. The
test verified opt-in, the routine scope, a persisted rest-time draft, an
unchanged original, pausing, disconnect, and account deletion. Deletion removed
the profile and OAuth references, and the active grant and pending code failed.
The disposable account was deleted and the pilot switch was turned off.

The pilot-enabled Android QA APK was built for the isolated x86_64 emulator
and verified with the production package ID and upload signature. On December 2,
the disposable account enabled linking in Android. In Claude Free, the current
setup was **Plugins → Add → Add custom connector**, with **Sign in now** and
**Use Claude’s published identity**. The hosted consent page showed the one
synthetic routine. Claude requested separate approvals for the read and edit,
then drafted the Dumbbell Row rest change from 120 to 90 seconds. Android
displayed revision 1 and saved it as a new routine. Firestore showed the original
at 120 seconds and the saved copy at 90 seconds. After disconnecting in Android,
a fresh Claude tool call required authentication. Deleting the account in
Android returned the app to sign-in and removed the disposable profile. The
production pilot is closed. The disconnected `Lastrep Pilot QA` connector was
removed from Claude and verified absent from the plugin list.

The December 2 Android walkthrough used the dev app, the
`demo-lastrep-assistant-review` Firebase emulators, and the local MCP endpoint.
Set `EXPO_PUBLIC_ASSISTANT_STAGING_QA=1` and
`EXPO_PUBLIC_LOCAL_FIREBASE_HOST=127.0.0.1` together to enable that setup.
The test verified that the consent starts off, the opt-in enables linking, and
the review shows the two draft edits. **Keep account** preserved the draft and
grant. Confirming deletion through Settings returned the app to sign-in. The
Functions emulator removed the account, draft, and OAuth records. The active
token and pending code failed afterward, and a second account stayed connected.

The privacy and account-deletion pages were published on December 2 with the
expanded routine drafting disclosures. The publication replaced the two legal
pages on `lastrep.web.app`. Play Console points to `https://lastrep.web.app/privacy/`,
and both deletion fields point to `https://lastrep.web.app/data-deletion/`.
The production pilot remains off.

Play Console was reviewed on December 2. **Fitness info** was optional,
collected, and non-ephemeral, with App functionality, Analytics, and
Personalization selected. The **Shared** box was unchecked. Keep those answers
for this connector change. Google Play's user-initiated transfer exception
appears to apply because the user opts in from the feature, then chooses and
explicitly shares a single routine with Claude for a one-hour grant. The user
can revoke that grant from the feature. Claude uses the user's own account.
This interpretation applies to the connector transfer. The app's existing
data declarations still cover its other fitness processing. Reassess if the
connector gains automatic sharing or a broader scope.
[Google Play Data safety guidance](https://support.google.com/googleplay/android-developer/answer/10787469)
and [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311).

The account-deletion callable lives in the main Functions codebase. For a
hosted staging check of the current consent and deletion flow, make the
callable available in the staging project and use a disposable account.
