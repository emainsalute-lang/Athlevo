# Firebase deployment setup

The Vercel app uses the Firebase JavaScript SDK with the public web configuration for `athlevo-15468`. Authentication uses email/password accounts. Firestore rules enforce account roles and assigned-team access independently of the application interface. The existing local/Sites SQL deployment is retained.

## Private shared team workspaces

### Live team updates

Shared-account sessions subscribe to the account-owned preferences document using a Firestore realtime listener. Committed workspace changes appear automatically on every signed-in teammate/player device. Local pending writes and repeated metadata events do not produce duplicate updates, and older revisions cannot replace newer records. The listener is removed on logout or account change. The interface reports live, connecting, offline and error states; Refresh remains available if listening fails.

Viewers receive new records immediately, including open read-only dialogs. Coach edits and active saves are protected: incoming changes wait while an editable form is open, and the existing conflict/reload flow prevents saving an older revision over newer data. This feature does not require new database rules and can ship independently of coach-only editing.

### Coach-only editing on a shared login

Shared team sessions now default to `viewer`. The creator receives a separate private coach code at signup in addition to the shared login code. Keep the coach code private; after signing in, use **Coach unlock** to enable editing in that browser session. **Lock editing**, logout or page reload clears the in-memory unlock. Teammates can view and post comments/questions but cannot save records or change account settings. Names on shared-account comments are self-reported, not verified individual identities.

Existing accounts must initialize their private coach code once before sharing the login. Because all users of an existing shared login have the same authenticated identity, first-time coach initialization cannot distinguish the rightful owner from someone already holding those credentials. If the old login has already been shared, the owner should privately rotate those credentials before initialization, then share only the team credentials after saving the private coach code. There is no client-side coach-code reset or retrieval.

Every protected preference-document write consumes a single-use proof. Tokens are HMAC-SHA-256 outputs derived from the private coach key, account UID and revision; the stored commitment is the SHA-256 hash of the next valid token. Rules verify the current token hash and an incremented revision atomically. The consumed proof cannot authorize the next write. The master coach key stays in memory and is never written to the database. Workspace, enrollment and audit mutations all advance the proof chain; sport-selection changes may update only `sportId`.

Comments/questions use `preferences/{uid}/comments/{id}` with bounded author/body/type fields and a server timestamp. Members may create and read comments but cannot update or delete them. No UI role switch grants a valid coach proof.

**Release requirement:** publish and validate the updated `firestore.rules` before activating this feature. Older rules allow every holder of the shared Firebase identity to modify its preferences document; interface restrictions alone do not secure that database. The saved deployment login returned HTTP 403 for both service usage and `firebaserules.rulesets.test` on `athlevo-15468`. Deployment requires a project-authorized operator. Do not merge the feature until database permissions are deployed and exercised.

Unassigned accounts now open their own private team workspace immediately after login. The old owner/staff chooser and console bootstrap instructions are removed from the app. The account's stored global role remains `viewer`; teammates get read-only access, and a verified private coach code enables management only inside that account's private workspace. Existing global administrators, assigned coaches/viewers, and linked family accounts keep their existing access and data paths.

Private workspace records, bounded audit history and enrollment profiles are saved in the existing account-owned `preferences/{uid}` document. The coach-only rule update adds write protection within that shared identity. Choosing a sport uses a merge write to preserve saved records. Workspace saves use transactions and revision checks; teammates sharing the same account see the same records across devices. Global staff-management routes reject private workspace managers.

The private document currently has a conservative 900 KB serialized storage cap below the provider's document limit. Oversized saves fail without replacing existing records; larger teams need a future document-partitioning storage upgrade. No legacy academy records are copied automatically into a private workspace. Existing administrators can export backups for an explicit restore.

## Legacy academy deployment setup (operator only)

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

This bootstrap is only for operators maintaining the original shared academy database. It is not needed for new private team workspaces. Public signup stores a global viewer with empty assignments and opens that account's own private workspace. Legacy academy staff may still use scoped invites; those codes determine the exact legacy staff role and teams. The Firebase Console owner can manage legacy bootstrap documents independently of client access rules.

## Deployment and login

### Shared team account login

New public accounts receive a random 128-bit team login code immediately after signup. Signup signs out the temporary Firebase session. The code is shown once with a save confirmation; **Continue to login** then opens the login form with the team email prefilled. The creator must sign in with the password and saved code before entering the app. Teammates use the same account email, password and login code and enter read-only mode. The coach keeps a separate private editing code. This is a shared credential, not separate member identities or MFA. Separate team invite codes remain available for staff who should use their own accounts.

The app derives the Firebase password from both the entered password and normalized team login code using SHA-256 with a versioned domain and unambiguous JSON encoding. Firebase then applies its own password storage protections. No raw login code or password is stored in Firestore, localStorage or workspace backups. An omitted or wrong login code cannot authenticate a code-enabled account, including through the older-account option.

Existing accounts can sign in using **My account does not have a login code yet**, then generate a code in Settings → My account → Shared team login. Code creation/replacement requires reauthentication with the current password and existing code if enabled. Password changes also require the current code and preserve it. Generating a replacement changes future sign-ins, but does not terminate already signed-in sessions. Replacing the shared login code does not reset the private coach code.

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
