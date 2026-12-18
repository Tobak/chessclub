# Chess Club

Runs a chess club: members and their fees, income and expenses, equipment, events, games and ratings.
Built like easycust: Next.js exported as static files (`app/`), Firebase Auth, Firestore and Hosting
(`../firebase/`). There is no server: `../firebase/firestore.rules` is what protects the data.

Only the people who run the club sign in. Members never do: they get a public page at `/club?id=...`, which the
owner turns on under Settings.

## Run it here

    cd ../firebase && npm start      # emulators, needs Java and the Firebase CLI
    cd ../app && npm install         # the first time
    npm run dev                      # http://localhost:3100
    npm run seed                     # made-up club; makes demo@example.com / chessclub if there is no account

Without `.env.local` the app uses the emulators (project `demo-chessclub`), where anybody can create an account.
`npm run seed -- --remove` takes the demo records out again. Stop the emulators with Ctrl+C: that is when they save
their data to `../firebase/emulator-data`.

| Emulator  | Port                                  |
|-----------|---------------------------------------|
| Console   | 4200                                  |
| Auth      | 9299                                  |
| Firestore | 8280                                  |
| Hosting   | 5200 (shows the last `npm run build`) |

Easycust uses other ports, so both can run together.

## Tests

    npm test                         # money, fees, ratings
    npm run test:rules               # security rules, on the running Firestore emulator

## Kinds of club

One app serves chess clubs, cultural associations, martial arts schools, bands and choirs, hiking clubs and
parents' associations. A club's `kind` gives it its icon (`public/icons/`), its starting fees and groups and the kinds of
equipment and events it is offered; its `modules` say which features show: games and ratings, grades and exams, groups
and attendance, sign-ups for events. All of it is in `src/lib/kinds.ts`. A club made before there were kinds has
neither, and is a chess club with games. Turning a module off hides it and deletes nothing.

Customers do not choose either. The administrator lets a founder in with a kind (and modules, if not the kind's own) and
changes a club's later, both in the admin panel (`../admin`); `firestore.rules` hold the founder to that kind and keep
owners from changing it. Settings only shows them. On the local emulators anybody may start any kind of club.

## Sign-ups by link and QR code

With the sign-up module on, an event can have a public page, `/signup?k={link}`, where members sign up with their name
and phone, without an account. The link is a random secret of 24 characters, made in the event's *Sign-up link*
dialog, which also shows its QR code and opens a poster to print (`/poster?id={event}`). What the page shows is a copy in
`publicEvents/{link}`, kept up to date by the app of anybody who can edit (`components/publish.tsx`); it closes by
itself once the event is past or full. Sign-ups wait in `publicEvents/{link}/requests` until somebody of the team adds
them to the event, matched to a member by phone or name (`lib/signup.ts`), or as a guest. Only the team reads them.
Anybody with the link can send a sign-up: the rules check its shape, not who sent it, so a leaked link can bring
nonsense to dismiss, never anything else. *Stop the link* ends it.

## The forum between clubs

`/forum` is where the clubs of one kind talk to each other: chess clubs with chess clubs, hiking clubs with hiking
clubs. Everybody in such a club reads it; owners and staff write, and every topic and reply carries the club's name and
the writer's, as they are at that moment (the rules check both, so nobody writes as another club). It lives in
`forums/{kind}/topics/{id}` and `.../posts/{id}`, outside the club, and unlike the club's records it is read live, a
page at a time, not kept whole on every device (`src/lib/forum.ts`).

Authors change or delete their own words, and each change or deletion writes what was there before to
`forums/{kind}/log` in the same batch (the rules check it is a faithful copy); only the admin panel reads it. A topic with replies stays: the replies are other people's. Everything else
is the administrator's, in the admin panel (`../admin`): reading, deleting any topic or reply, and blocking a club,
which then still reads but writes nothing (`forumBlocks/{org}`). What the administrator writes there is signed
"Moderator".

## How the money works

- Amounts are whole cents everywhere; `src/lib/money.ts` writes them out.
- `charges` is what members were asked to pay, `money` is the ledger. A payment covers a member's oldest charge first
  (`src/lib/finance.ts`), so parts and paying ahead need nothing special.
- Nobody can edit or delete a charge or a ledger line, not even the owner: the rules only allow cancelling it, with a
  reason. To correct a mistake, cancel it and enter it again.
- An expense a member paid themselves leaves the cash box or the bank only once it is marked as paid back.

Ratings are Elo, worked out from all games each time (`src/lib/rating.ts`), so a result can be corrected at any time.

## How tournaments work

- An event can be run as a tournament: Swiss, round robin or double round robin. The pairings are a `tournaments`
  record under the event's id; each result is an ordinary game whose id follows from the round and the pair, so the
  ratings and the games page see them like any other (`src/lib/tournament.ts`).
- Swiss rounds are paired in the browser by BBP Pairings (FIDE Dutch system), in `public/engine`; its README says where
  it came from and under which licences. Round robins use the FIDE Berger tables, with the order drawn by lot.
- Forfeits (+ – −) give the points but do not count for the rating, and the two may be paired again.
- Standings: Buchholz without the lowest, Buchholz, Sonneborn-Berger for a Swiss; Sonneborn-Berger, then wins, for a
  round robin. A round not played counts as FIDE's dummy opponent.
- Guests from outside the club are kept as members marked `guest`, not active, and never named on the public page.

## The guide

`/howto` explains every page in Greek and English, with numbered pictures. The text is in `src/lib/howto.ts`; the
pictures are taken by `npm run howto` (all) or `npm run howto -- fees tournament` (some), on emulators of their own
with demo data, so your local data is never touched. It needs Edge or Chrome, and Java. `npm test` fails when a page
has no topic, a label in the text no longer exists, or a picture is missing. Every change users can notice updates
it: see `../.claude/skills/update-how-to/SKILL.md`.

## Languages

Greek is the default, English is at the top right. Texts are written in English as `t('Save club')` and translated in
`src/lib/el.ts`. A text missing there does not compile.

## Put it online

1. In the Firebase console create a project, a web app and a Firestore database. Turn on Email/Password sign-in.
2. Copy `.env.example` to `.env.production.local` and fill it in. Put the project id in `../firebase/.firebaserc`.
3. `npm run deploy`.
4. The sign-in page online does not create accounts. Add the owner's account in the console (Authentication), then an
   empty document `founders/{their uid}` in Firestore. That account can then create the club and invite others.
