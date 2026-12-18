# Chess Club admin

Manages the accounts of Chess Club: list, create, allow to start a club, disable, delete, reset a password, log in as
somebody. It also keeps the forum between clubs in order. It runs on this computer only, at http://localhost:4720, and only greyhatt@gmail.com can sign in to it.

## The first time

1. `npm install`
2. In the [Firebase console](https://console.firebase.google.com/project/chessclub-9d3a0/settings/serviceaccounts/adminsdk)
   press *Generate new private key*, and save the file as `.chessclub\service-account.json` in your Windows user folder
   (`C:\Users\<you>\.chessclub\service-account.json`).

That file can do anything to the project, whatever the security rules say. Never share it, and never put it in this
folder: XAMPP may serve everything under `htdocs`. If it leaks, delete the key in the Google Cloud console.

## Every time

    npm start

If the administrator has no Chess Club account yet, the page asks for a password and creates it.

`npm run local` works on the local emulators instead (`cd ../firebase && npm start` first). `npm test` uses emulators
of its own.

## Good to know

- *Log in as* opens the live app, which shows a notice for as long as it lasts. Changes are real, in the user's name.
- *Allow a club* is the `founders/{uid}` document: without it, an account that signs in online cannot create a club.
  It holds the kind of club they may start, and the features if they are not the kind's usual ones. They cannot choose
  another: the security rules refuse it.
- *Kind and features* changes an owner's club, for everybody in it at once. Turning a feature off only hides it. A new
  kind does not change the club's fees, groups or grades: the owner does that in Settings.
- `kinds.json` lists the kinds and features as the app has them (`app/src/lib/kinds.ts`). Change both together: a test
  in the app checks that they agree.
- Deleting an owner keeps their club unless the box is ticked. Neither can be undone.
- Each time the list is loaded it reads one document per club, member and allowed founder, out of the free 50,000 a
  day.
- *Forum*, under the users: the latest 50 topics of each kind of club. *Read* shows a topic with its replies, each with the writer's account email, and each of
  which can be deleted there; *Delete* takes a whole topic with its replies. *Block* stops a club from writing in the
  forum: it can still read it, and the app tells it so. What it wrote stays until you delete it. Authors can only
  remove their own words, and not a topic others have replied to: that is left to you. Deleting a club unblocks it.
- *New topic as Moderator*, and the reply box under *Read*, write in the forum signed "Moderator", with a mark in
  the app that nobody else can use. Clubs can reply; only you can delete it, here.
- *Forum history*, under the forum: the latest 100 edits and deletions, each with what was there before it and who had
  written it. Authors' own edits and deletions are recorded by the app in the same write, and the rules refuse them
  otherwise; deletions here are recorded too, marked "by you, here". Nothing removes the history.
- Loading the forum reads one document per topic shown and per blocked club, and up to 100 per kind of club for the
  history; *Read* one per reply.
- Port 4720: next to the Easycust admin (4700) and clear of the emulators' 4710.
