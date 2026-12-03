# Firebase deployment setup

The Vercel app uses the Firebase JavaScript SDK with the public web configuration for `athlevo-15468`. Authentication uses email/password accounts. Firestore rules enforce account roles and assigned-team access independently of the application interface. The existing local/Sites SQL deployment is retained.

## One-time console setup

1. In Firebase Authentication, enable Email/Password. Under Settings → Authorized domains, add `aathlevo.vercel.app` and any custom domain you use.
2. Create the default Firestore database in Production mode.
3. Open Firestore → Rules. Replace the rules with the complete contents of [firestore.rules](../firestore.rules) and click Publish. Do not use public `allow read, write: if true` rules.
4. In Authentication → Users → Add user, create your own account with a private password. Copy its User UID.
5. In Firestore → Data → Start collection, enter `accounts`. Use that exact UID as the document ID. Add these fields:

| Field | Type | Value |
| --- | --- | --- |
| `role` | string | `admin` |
| `name` | string | Your full name |
| `email` | string | Your account email |
| `teamIds` | array | Empty |
| `athleteIds` | array | Empty |

Do this administrator bootstrap only for the academy owner. Public signup creates a viewer with empty team and family assignments. A requested team or role is informational and grants no access. Staff enter a team invite code to join immediately; individual approval is not required. Users cannot choose their own privileges: the code determines their exact staff role and teams. The Firebase Console owner can manage the bootstrap document even when client access rules deny writes.

## Deployment and login

### Shared team account login

New public accounts receive a random 128-bit team login code immediately after signup. Signup signs out the temporary Firebase session. The code is shown once with a save confirmation; **Continue to login** then opens the login form with the team email prefilled. The creator must sign in with the password and saved code before entering the app. Teammates use the same account email, password and code and therefore have the same permissions. This is a shared credential, not separate member identities or MFA. Separate team invite codes remain available for staff who should use their own accounts.

The app derives the Firebase password from both the entered password and normalized team login code using SHA-256 with a versioned domain and unambiguous JSON encoding. Firebase then applies its own password storage protections. No raw login code or password is stored in Firestore, localStorage or workspace backups. An omitted or wrong login code cannot authenticate a code-enabled account, including through the older-account option.

Existing accounts can sign in using **My account does not have a login code yet**, then generate a code in Settings → My account → Shared team login. Code creation/replacement requires reauthentication with the current password and existing code if enabled. Password changes also require the current code and preserve it. Generating a replacement changes future sign-ins, but does not terminate already signed-in sessions.

Firebase's email password recovery resets the underlying credential and clears the previous code requirement. After recovery, sign in using the no-code option with the new password and generate a new team code in My account. Only the account email holder receives recovery emails. Team login codes do not assign academy permissions; existing owner and team roles are retained.

Push the repository and let Vercel deploy it using the tracked `vercel.json`. Firebase is selected automatically on `*.vercel.app`. For a custom domain, configure `NEXT_PUBLIC_AUTH_PROVIDER=firebase` and redeploy. Sign in normally with the account email and password. There is no need to give users API keys or Turso settings.

The public web configuration can be overridden with the corresponding `NEXT_PUBLIC_FIREBASE_*` environment variables. Never place a Firebase service-account private key in frontend variables or this repository. Analytics is not initialized by the login integration.

## Add staff and protect teams

### Instant team access with invite codes

Publish the current `firestore.rules` in Firebase Console → Firestore Database → Rules before using team codes. A GitHub/Vercel deployment does not publish Firestore rules.

In Settings → Staff access, use **Create team code** to select a saved team and either coach or read-only viewer access. Share the code privately. Users create an account, choose **I'm joining an existing team**, and enter the code to join immediately, without individual approval. Existing unassigned viewer accounts can use codes too. Codes expire after seven days; revoke them in Staff access to stop new joins. Revoking a code does not remove existing members; remove their team assignments in Staff access.

Only administrators can create or list codes. Signed-in users can look up a complete random 128-bit code. Firestore rules independently validate that the code is active and unexpired and that its exact team list and staff role match the account update. An unassigned viewer can redeem a code; already assigned accounts, administrators, and linked family accounts cannot use this flow to change their access. No invite can grant administrator or family access.

Staff assignments are saved directly to account documents and loaded into the administrator workspace. Saving an older workspace cannot overwrite an invite assignment; deleting a team removes that team's assignment on the next academy save.

After signing in as the administrator, use Settings → Staff access → Create account directly. Then select the teams each staff account may access. Newly created staff have empty team assignments and cannot see other teams' records. Viewers cannot save workspace changes. Coaches can save only their assigned team projections; full academy records, account permissions, and audit data are administrator-only. Account permissions are re-read inside save transactions so revocation applies to pending writes.

The first save initializes the academy catalog and workspace in Firestore. Workspace JSON is split into bounded documents to avoid Firestore's per-document size limit. Firestore transaction write limits still apply when publishing large rosters or many account assignments; large imports require a separate record-level import implementation.

## Current integration scope

Connected: Firebase sign-in/sign-out, password reset/change, administrator staff creation, team access assignments, core player/team/session/match/statistics records, player profile fields, registration profile details, and linked family schedule and published game-plan reads.

Not yet ported: changing profile photos, public application review/imports, custom invitation links, family contact/availability/absence/consent submissions, session comments, and external delivery/automation. Those actions report an explicit unavailable message. Do not rely on those workflows in the Firebase deployment until they are implemented. Local and Sites deployments continue using their existing SQL implementations.

No existing SQL data or accounts are copied automatically. Firebase Authentication accounts and Firebase workspace records are separate. Administrators can restore a workspace JSON backup after signing in; enrollment documents, family submissions, and delivery history require a separate migration.
