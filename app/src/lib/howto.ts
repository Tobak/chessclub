/* The guide at /howto. Keep it true: ../../.claude/skills/update-how-to/SKILL.md says how.

   [[Save club]] is a label of the app, by its key in el.ts. It is printed as the
   reader sees it on the button, so renaming a button renames it here too.
   A step's number is the number drawn on the picture (scripts/howto-shots.mjs). */
import type { Module } from './kinds';

export interface Both { el: string; en: string }
export interface Topic {
  id: string;
  /** The folders of src/app this topic explains. Every page has to be in one: see tests/unit/howto.test.ts. */
  pages: string[];
  /** Where "Open this page" leads. */
  open?: string;
  /** Shown only to clubs that use it. */
  module?: Module;
  title: Both;
  intro: Both;
  steps: Both[];
}

export const TOPICS: Topic[] = [
  {
    id: 'start', pages: ['settings'], open: '/settings',
    title: { el: 'Πρώτα βήματα', en: 'First steps' },
    intro: { el: 'Συμπληρώστε τα στοιχεία του συλλόγου και τις συνδρομές. Μόνο ο ιδιοκτήτης αλλάζει αυτές τις ρυθμίσεις.', en: 'Fill in the club’s details and its fees. Only the owner can change these settings.' },
    steps: [
      { el: 'Ανοίξτε τις [[Settings]] από το μενού.', en: 'Open [[Settings]] from the menu.' },
      { el: 'Στο [[Days to pay a fee]] ορίστε πόσες ημέρες έχει ένα μέλος για να πληρώσει. Μετά η χρέωση φαίνεται ληξιπρόθεσμη.', en: 'Under [[Days to pay a fee]], set how long a member has to pay. After that the charge shows as overdue.' },
      { el: 'Γράψτε διεύθυνση, τηλέφωνο ή ΑΦΜ, όπως θέλετε να τυπώνονται στις αποδείξεις.', en: 'Type the address, phone or tax number as they should be printed on receipts.' },
      { el: 'Πατήστε [[Save club]]. Κάθε ενότητα πιο κάτω έχει το δικό της κουμπί αποθήκευσης.', en: 'Press [[Save club]]. Each section further down has a save button of its own.' },
      { el: 'Για κάθε είδος συνδρομής πατήστε [[Add a fee]] και γράψτε όνομα, ποσό και κάθε πότε πληρώνεται, π.χ. ενήλικες και παιδιά.', en: 'For each kind of fee, press [[Add a fee]] and give its name, amount and how often it is paid, such as adults and juniors.' },
      { el: 'Πατήστε [[Save fees]]. Όσα έχουν ήδη χρεωθεί δεν αλλάζουν.', en: 'Press [[Save fees]]. What has been charged already does not change.' },
    ],
  },
  {
    id: 'overview', pages: ['(overview)'], open: '/',
    title: { el: 'Η επισκόπηση', en: 'The overview' },
    intro: { el: 'Η πρώτη σελίδα: πόσα έχει ο σύλλογος, ποιοι χρωστούν και τι έρχεται.', en: 'The first page: what the club has, who owes and what is coming up.' },
    steps: [
      { el: 'Πόσα έχει ο σύλλογος, στο ταμείο και στην τράπεζα, και πόσα χρωστούν τα μέλη.', en: 'What the club has, in cash and in the bank, and what members owe.' },
      { el: '[[Who owes fees]], με όσους έχουν ληξιπρόθεσμα πρώτους. Πατήστε ένα όνομα για την καρτέλα του μέλους.', en: '[[Who owes fees]], those overdue first. Press a name to open the member.' },
      { el: 'Οι επόμενες εκδηλώσεις.', en: 'The next events.' },
      { el: 'Με την [[Payment]] καταχωρίζετε γρήγορα μια πληρωμή μέλους.', en: '[[Payment]] records a member’s payment quickly.' },
      { el: 'Με το [[Expense]] καταχωρίζετε ένα έξοδο.', en: '[[Expense]] records something the club paid for.' },
      { el: 'Με το [[Result]] γράφετε το αποτέλεσμα μιας παρτίδας.', en: '[[Result]] records the result of a game.' },
    ],
  },
  {
    id: 'members', pages: ['members'], open: '/members',
    title: { el: 'Μέλη', en: 'Members' },
    intro: { el: 'Τα μέλη δεν συνδέονται στην εφαρμογή. Τα καταχωρίζετε εσείς.', en: 'Members never sign in. You keep their records.' },
    steps: [
      { el: 'Πατήστε [[New member]]. Γράψτε όνομα, έτος γέννησης και ποια συνδρομή πληρώνει. Για τα παιδιά γράψτε και έναν γονέα.', en: 'Press [[New member]]. Fill in the name, year of birth and which fee they pay. For a child, add a parent too.' },
      { el: 'Τσεκάρετε το [[Show their name and rating on the public page]] μόνο αν το μέλος συμφωνεί. Για τα παιδιά ρωτήστε πρώτα τον γονέα.', en: 'Tick [[Show their name and rating on the public page]] only if the member agrees. For a child, ask a parent first.' },
      { el: 'Για πολλά μέλη μαζί πατήστε [[Import]]: κατεβάστε το πρότυπο με το [[Download the template]], συμπληρώστε το στο Excel, αποθηκεύστε το ως CSV και επιλέξτε το. Πριν προστεθεί οτιδήποτε βλέπετε πόσα μέλη θα μπουν και ποιες γραμμές έχουν λάθος. Όσοι υπάρχουν ήδη με το ίδιο όνομα παραλείπονται.', en: 'For many members at once, press [[Import]]: get the file with [[Download the template]], fill it in in Excel, save it as CSV and choose it. Before anything is added you see how many members will come in and which lines have a mistake. Anybody already here under the same name is left out.' },
      { el: 'Γράψτε όνομα, τηλέφωνο ή email για να βρείτε κάποιον.', en: 'Type a name, phone or email to find somebody.' },
      { el: 'Περιορίστε τη λίστα ανά συνδρομή, ή δείτε όσους έφυγαν από τον σύλλογο.', en: 'Narrow the list by fee, or see those who left the club.' },
      { el: 'Πατήστε ένα όνομα για την καρτέλα του μέλους.', en: 'Press a name to open the member.' },
    ],
  },
  {
    id: 'member', pages: ['member'],
    title: { el: 'Η καρτέλα του μέλους', en: 'A member’s page' },
    intro: { el: 'Χρεώσεις, πληρωμές, παρτίδες και στοιχεία ενός μέλους, μαζί.', en: 'A member’s charges, payments, games and details, in one place.' },
    steps: [
      { el: 'Πατήστε [[Payment]] όταν πληρώνει. Η πληρωμή καλύπτει πρώτα την παλαιότερη χρέωση. Αν δώσει περισσότερα, τα υπόλοιπα μετρούν για τις επόμενες.', en: 'Press [[Payment]] when they pay. A payment covers the oldest charge first. Anything more counts towards the next ones.' },
      { el: 'Με τη [[Charge]] χρεώνετε κάτι μόνο σε αυτό το μέλος, π.χ. ένα βιβλίο.', en: '[[Charge]] asks this member alone for something, such as a book.' },
      { el: 'Το [[Remind]] ανοίγει ένα email με όσα χρωστάει, έτοιμο για αποστολή από τη δική σας εφαρμογή.', en: '[[Remind]] opens an email listing what they owe, ready to send from your own email app.' },
      { el: 'Μια χρέωση δεν διαγράφεται: την ακυρώνετε, με αιτιολογία. Το ίδιο ισχύει για τις πληρωμές.', en: 'A charge cannot be deleted: you cancel it, giving a reason. The same goes for payments.' },
      { el: 'Με την [[Edit]] αλλάζετε τα στοιχεία, ή σημειώνετε ότι έφυγε από τον σύλλογο.', en: '[[Edit]] changes their details, or marks that they left the club.' },
      { el: 'Για όποιον έφυγε, ο ιδιοκτήτης μπορεί να πατήσει [[Erase personal details]]: μένουν μόνο τα ποσά και οι παρτίδες. Δεν αναιρείται.', en: 'For somebody who left, the owner can press [[Erase personal details]]: only the sums and the games remain. It cannot be undone.' },
    ],
  },
  {
    id: 'fees', pages: ['fees'], open: '/fees',
    title: { el: 'Συνδρομές', en: 'Fees' },
    intro: { el: 'Κάθε μήνα (ή τρίμηνο ή χρόνο) χρεώνετε τη συνδρομή σε όλους μαζί, και βλέπετε ποιοι δεν πλήρωσαν.', en: 'Each month (or quarter, or year) you charge the fee to everyone at once, and see who has not paid.' },
    steps: [
      { el: 'Πατήστε το κουμπί της συνδρομής για να χρεωθούν όλα τα μέλη της για την τρέχουσα περίοδο. Κανείς δεν χρεώνεται δύο φορές για την ίδια περίοδο.', en: 'Press the button of a fee to charge all its members for the current period. Nobody is charged twice for the same period.' },
      { el: 'Με το [[Charge members]] χρεώνετε κάτι έκτακτο σε όποια μέλη επιλέξετε, π.χ. μια εκδρομή.', en: '[[Charge members]] asks the members you choose for something extra, such as a trip.' },
      { el: 'Πατήστε [[Payment]] δίπλα σε κάποιον όταν πληρώσει. Το ποσό που χρωστάει είναι ήδη συμπληρωμένο.', en: 'Press [[Payment]] next to somebody when they pay. What they owe is already filled in.' },
      { el: 'Σε κόκκινο ό,τι πέρασε την προθεσμία πληρωμής.', en: 'Red is what is past the date it was due.' },
      { el: 'Με την [[Export]] παίρνετε τη λίστα σε αρχείο για Excel.', en: '[[Export]] saves the list as a file for Excel.' },
    ],
  },
  {
    id: 'money', pages: ['money', 'receipt'], open: '/money',
    title: { el: 'Ταμείο', en: 'The ledger' },
    intro: { el: 'Κάθε ευρώ που μπαίνει ή βγαίνει, στο ταμείο ή στην τράπεζα.', en: 'Every euro that comes in or goes out, in cash or at the bank.' },
    steps: [
      { el: 'Με τα [[Income]] καταχωρίζετε ό,τι δεν είναι συνδρομή: δωρεά, χορηγία, επιχορήγηση.', en: '[[Income]] records what is not a fee: a donation, a sponsor, a grant.' },
      { el: 'Με το [[Expense]] καταχωρίζετε ένα έξοδο. Αν το πλήρωσε ένα μέλος από την τσέπη του, επιλέξτε το στο [[Who paid]]: φαίνεται ότι του χρωστάτε μέχρι να του τα δώσετε.', en: '[[Expense]] records something the club paid for. If a member paid out of their own pocket, choose them under [[Who paid]]: it shows as owed to them until they are paid back.' },
      { el: 'Με το [[Move money]] καταγράφετε κατάθεση από το ταμείο στην τράπεζα, ή ανάληψη.', en: '[[Move money]] records cash taken to the bank, or drawn from it.' },
      { el: 'Βρείτε μια κίνηση με όνομα, κατάστημα ή αριθμό απόδειξης, ή περιορίστε τη λίστα ανά έτος και κατηγορία.', en: 'Find an entry by name, shop or receipt number, or narrow the list by year and category.' },
      { el: 'Πόσα χρωστάτε σε μέλη που πλήρωσαν για τον σύλλογο.', en: 'What you owe to members who paid for the club.' },
      { el: 'Πατήστε μια κατηγορία για να ανοίξετε την κίνηση: τυπώνετε [[Receipt]], ή την ακυρώνετε με αιτιολογία. Καμία κίνηση δεν διαγράφεται. Οι αποδείξεις αριθμούνται με τη σειρά, αλλά είναι βεβαιώσεις πληρωμής και όχι φορολογικά στοιχεία.', en: 'Press a category to open the entry: print a [[Receipt]], or cancel it with a reason. No entry is ever deleted. Receipts are numbered in order, but they are proof of payment, not tax documents.' },
    ],
  },
  {
    id: 'equipment', pages: ['equipment'], open: '/equipment',
    title: { el: 'Εξοπλισμός', en: 'Equipment' },
    intro: { el: 'Ό,τι έχει ο σύλλογος, από σκακιέρες ως στολές και όργανα: πού είναι και ποιος το έχει δανειστεί.', en: 'What the club owns, from boards to costumes and instruments: where it is and who has borrowed it.' },
    steps: [
      { el: 'Πατήστε [[New equipment]]. Με το [[Record what it cost as an expense]] η αγορά μπαίνει και στο ταμείο, με μια κίνηση.', en: 'Press [[New equipment]]. With [[Record what it cost as an expense]], the purchase goes into the ledger as well, in one step.' },
      { el: 'Για να δανείσετε, ανοίξτε το αντικείμενο και πατήστε [[Lend to a member]]: επιλέξτε το μέλος και πόσα παίρνει. Μπορείτε να δανείσετε μέρος τους, σε περισσότερα μέλη, αλλά όχι περισσότερα από όσα έχει ο σύλλογος. Όταν επιστραφούν, αφαιρέστε τη γραμμή ή μειώστε τον αριθμό. Εδώ φαίνεται ποιος έχει πόσα και από πότε.', en: 'To lend, open the item and press [[Lend to a member]]: choose the member and how many they take. You can lend some of them, to several members, but not more than the club has. When they come back, remove the line or lower the number. Here you see who has how many, and since when.' },
      { el: 'Δείτε μόνο όσα είναι δανεισμένα ή φθαρμένα.', en: 'See only what is lent out, or worn or broken.' },
      { el: 'Με την [[Export]] παίρνετε την απογραφή σε αρχείο για Excel.', en: '[[Export]] saves the inventory as a file for Excel.' },
    ],
  },
  {
    id: 'events', pages: ['events', 'event'], open: '/events',
    title: { el: 'Εκδηλώσεις', en: 'Events' },
    intro: { el: 'Συναντήσεις, μαθήματα, εκδρομές, παραστάσεις και τουρνουά.', en: 'Meetings, lessons, trips, performances and tournaments.' },
    steps: [
      { el: 'Στις [[Events]] πατήστε [[New event]]. Με το [[Show it on the public page]] τη βλέπουν και όσοι δεν συνδέονται.', en: 'In [[Events]], press [[New event]]. With [[Show it on the public page]], people who do not sign in see it too.' },
      { el: 'Με την [[Edit]] αλλάζετε ημερομηνία, ώρα, τόπο ή τέλος συμμετοχής.', en: '[[Edit]] changes the date, time, place or entry fee.' },
      { el: 'Με το [[Charge entry fee]] χρεώνετε τη συμμετοχή σε όσους παίζουν.', en: '[[Charge entry fee]] asks those who play for the entry fee.' },
      { el: 'Με τα [[Pairings]] τρέχετε την εκδήλωση ως τουρνουά: δείτε το επόμενο θέμα.', en: '[[Pairings]] runs the event as a tournament: see the next topic.' },
      { el: 'Χωρίς τουρνουά, γράφετε κάθε παρτίδα με το [[Result]], και η κατάταξη της εκδήλωσης βγαίνει μόνη της.', en: 'Without a tournament, record each game with [[Result]], and the table of the event fills in by itself.' },
    ],
  },
  {
    id: 'tournament', pages: [], module: 'games',
    title: { el: 'Τουρνουά και ζευγάρια', en: 'Tournaments and pairings' },
    intro: { el: 'Ελβετικό σύστημα ή πουλ, με ζευγάρια κατά τους κανόνες της FIDE.', en: 'Swiss or round robin, with pairings by the FIDE rules.' },
    steps: [
      { el: 'Στην εκδήλωση πατήστε [[Pairings]]. Επιλέξτε σύστημα, γύρους και παίκτες. Παίκτες εκτός συλλόγου μπαίνουν ως καλεσμένοι.', en: 'In the event, press [[Pairings]]. Choose the system, the rounds and the players. Players from outside the club join as guests.' },
      { el: 'Κάθε γύρος έχει τα ζευγάρια του. Το πουλ φτιάχνει όλους τους γύρους μαζί, με κλήρο.', en: 'Each round has its own pairings. A round robin makes all its rounds at once, drawn by lot.' },
      { el: 'Διαλέξτε το αποτέλεσμα σε κάθε σκακιέρα. Το + – − είναι νίκη χωρίς αγώνα: δεν μετράει στη βαθμολογία.', en: 'Choose the result on each board. + – − is a win without playing: it does not count for the rating.' },
      { el: 'Στο ελβετικό, όταν μπουν όλα τα αποτελέσματα, πατήστε το κουμπί για τον επόμενο γύρο. Σημειώστε όσους λείπουν. Πριν μπει αποτέλεσμα, μπορείτε να κάνετε [[Change]] τα ζευγάρια ή να πάρετε πίσω τον γύρο.', en: 'In a Swiss, once every result is in, press the button for the next round. Mark anybody who is away. Before the first result you can [[Change]] the pairings, or take the round back.' },
      { el: 'Η κατάταξη, με Buchholz και Sonneborn-Berger για τις ισοβαθμίες.', en: 'The standings, with Buchholz and Sonneborn-Berger to break ties.' },
      { el: 'Το εικονίδιο [[Withdraw]] σταματά να ζευγαρώνεται ένας παίκτης. Όσα έπαιξε μένουν.', en: 'The [[Withdraw]] icon stops a player being paired. What they played stays.' },
      { el: 'Με την [[Print pairings]] τυπώνετε τα ζευγάρια του γύρου που βλέπετε, για τις σκακιέρες και τον πίνακα ανακοινώσεων. Με την [[Print standings]] τυπώνετε μόνο την κατάταξη.', en: '[[Print pairings]] prints the pairings of the round you are looking at, for the boards and the notice board. [[Print standings]] prints the standings alone.' },
    ],
  },
  {
    id: 'games', pages: ['games'], open: '/games', module: 'games',
    title: { el: 'Παρτίδες και βαθμολογία', en: 'Games and ratings' },
    intro: { el: 'Η βαθμολογία Elo του συλλόγου βγαίνει από όλες τις παρτίδες, με τη σειρά που παίχτηκαν.', en: 'The club’s Elo rating comes from every game, in the order they were played.' },
    steps: [
      { el: 'Πατήστε [[New result]] για μια παρτίδα εκτός τουρνουά. Αφαιρέστε το [[Counts for the rating]] για φιλικές ή πολύ γρήγορες παρτίδες.', en: 'Press [[New result]] for a game outside a tournament. Untick [[Counts for the rating]] for friendly or very fast games.' },
      { el: 'Η [[Ranking]] των μελών, από τον πιο δυνατό.', en: 'The members’ [[Ranking]], strongest first.' },
      { el: 'Δίπλα σε κάθε όνομα, πόσο ανέβηκε ή κατέβηκε η βαθμολογία του με αυτή την παρτίδα.', en: 'Next to each name, how much that game moved their rating.' },
      { el: 'Με το μολύβι ([[Edit]]) διορθώνετε ένα αποτέλεσμα. Όλες οι βαθμολογίες μετά από αυτό υπολογίζονται ξανά.', en: 'The pencil ([[Edit]]) corrects a result. Every rating after it is worked out again.' },
    ],
  },
  {
    id: 'signups', pages: [], module: 'signups',
    title: { el: 'Δηλώσεις συμμετοχής', en: 'Sign-ups' },
    intro: { el: 'Ποιοι έρχονται σε μια εκδρομή ή παράσταση, και πόσες θέσεις μένουν.', en: 'Who is coming to a trip or performance, and how many places are left.' },
    steps: [
      { el: 'Με την [[Edit]] ορίστε τις [[Places (0 for no limit)]].', en: 'With [[Edit]], set the [[Places (0 for no limit)]].' },
      { el: 'Πατήστε [[Sign-ups]] και τσεκάρετε όσους έρχονται. Αν ξεπεράσουν τις θέσεις, η εφαρμογή σας προειδοποιεί.', en: 'Press [[Sign-ups]] and tick who is coming. If they are more than the places, the app warns you.' },
      { el: 'Στο [[Who is coming]] φαίνονται τα ονόματα και πόσες θέσεις πιάστηκαν.', en: '[[Who is coming]] lists them, with how many places are taken.' },
      { el: 'Με το [[Charge entry fee]] χρεώνετε τη συμμετοχή σε όσους δήλωσαν.', en: '[[Charge entry fee]] asks those who signed up for the fee.' },
    ],
  },
  {
    id: 'signuplink', pages: ['signup', 'poster'], module: 'signups',
    title: { el: 'Δηλώσεις με σύνδεσμο και QR', en: 'Sign-ups by link and QR code' },
    intro: { el: 'Τα μέλη δηλώνουν μόνα τους από το κινητό, χωρίς λογαριασμό. Εσείς επιβεβαιώνετε.', en: 'Members sign up by themselves from their phone, with no account. You confirm them.' },
    steps: [
      { el: 'Στην εκδήλωση πατήστε [[Sign-up link]] και μετά [[Make the link]].', en: 'In the event, press [[Sign-up link]], then [[Make the link]].' },
      { el: 'Με την [[Copy]] στέλνετε τον σύνδεσμο στα μέλη. Με την [[Print the QR code]] τυπώνετε αφίσα για τον πίνακα ανακοινώσεων, και με τη [[Download as PNG]] κατεβάζετε τον κωδικό ως εικόνα.', en: '[[Copy]] the link to send it to members, [[Print the QR code]] as a poster for the notice board, or [[Download as PNG]] to save the code as an image.' },
      { el: 'Όποιος τον ανοίξει γράφει όνομα και τηλέφωνο. Η σελίδα δείχνει πόσες θέσεις μένουν και κλείνει όταν γεμίσει ή περάσει η μέρα.', en: 'Whoever opens it types their name and phone. The page shows how many places are left, and closes when full or once the day is past.' },
      { el: 'Οι δηλώσεις εμφανίζονται στην εκδήλωση, στο [[Signed up on the page]]. Η εφαρμογή βρίσκει το μέλος από το τηλέφωνο ή το όνομα· ελέγξτε το και πατήστε [[Add]].', en: 'Sign-ups appear in the event, under [[Signed up on the page]]. The app finds the member by phone or name: check it and press [[Add]].' },
      { el: 'Με την [[Stop the link]] η σελίδα και ο κωδικός QR σταματούν να λειτουργούν.', en: '[[Stop the link]] makes the page and its QR code stop working.' },
    ],
  },
  {
    id: 'attendance', pages: ['attendance'], open: '/attendance', module: 'attendance',
    title: { el: 'Παρουσίες', en: 'Attendance' },
    intro: { el: 'Ποιος ήρθε σε κάθε μάθημα, πρόβα ή προπόνηση, για κάθε τμήμα.', en: 'Who came to each class, rehearsal or training, group by group.' },
    steps: [
      { el: 'Φτιάξτε τα τμήματα στις [[Settings]], στις [[Groups]]. Βάλτε κάθε μέλος στο τμήμα του με την [[Edit]] στην καρτέλα του.', en: 'Make the groups in [[Settings]], under [[Groups]]. Put each member in theirs with [[Edit]] on their page.' },
      { el: 'Επιλέξτε τμήμα και ημέρα.', en: 'Choose the group and the day.' },
      { el: 'Τσεκάρετε όσους ήρθαν. Το [[Everyone came]] τσεκάρει όλους.', en: 'Tick who came. [[Everyone came]] ticks them all.' },
      { el: 'Πατήστε [[Save attendance]]. Ένα παρουσιολόγιο ανά τμήμα και ημέρα: για να διορθώσετε ένα παλιό, ανοίξτε το από τα [[Registers]].', en: 'Press [[Save attendance]]. There is one register a day for each group: to correct an old one, open it from [[Registers]].' },
      { el: 'Δίπλα, πόσο συχνά ήρθε το καθένα μέλος στα τελευταία δέκα μαθήματα. Κάτω από το μισό σε κόκκινο.', en: 'Beside it, how often each member came to the last ten sessions. Under half is in red.' },
    ],
  },
  {
    id: 'grades', pages: ['grades'], open: '/grades', module: 'grades',
    title: { el: 'Βαθμοί και εξετάσεις', en: 'Grades and exams' },
    intro: { el: 'Ζώνες ή επίπεδα: ποιος έχει ποιο, και από πότε.', en: 'Belts or levels: who holds which, and since when.' },
    steps: [
      { el: 'Ορίστε τις ζώνες ή τα επίπεδα στις [[Settings]], στους [[Grades]], από το πρώτο ως το ανώτερο.', en: 'Set the belts or levels in [[Settings]], under [[Grades]], from the first to the highest.' },
      { el: 'Μετά από εξετάσεις πατήστε [[Record a grading]]: επιλέξτε βαθμό και ημερομηνία, και τσεκάρετε όσους πέρασαν.', en: 'After an exam, press [[Record a grading]]: choose the grade and the date, and tick who passed.' },
      { el: 'Το [[Passed the next]] δίπλα σε ένα μέλος καταγράφει τον επόμενο βαθμό μόνο για αυτό.', en: '[[Passed the next]] beside a member records the next grade for them alone.' },
      { el: 'Δείτε μόνο όσους έχουν έναν βαθμό, π.χ. για να καλέσετε όσους είναι έτοιμοι για εξετάσεις.', en: 'See only those who hold one grade, such as to invite those ready for an exam.' },
      { el: 'Στις [[Latest gradings]] πατήστε τον βαθμό για να τον διορθώσετε ή να τον διαγράψετε.', en: 'In [[Latest gradings]], press the grade to correct or delete it.' },
    ],
  },
  {
    id: 'reports', pages: ['reports'], open: '/reports',
    title: { el: 'Αναφορές', en: 'Reports' },
    intro: { el: 'Έσοδα και έξοδα της χρονιάς, για τη γενική συνέλευση.', en: 'The year’s income and expenses, for the general meeting.' },
    steps: [
      { el: 'Επιλέξτε το έτος.', en: 'Choose the year.' },
      { el: 'Έσοδα, έξοδα και τι περίσσεψε. Οι μεταφορές και τα αρχικά υπόλοιπα δεν μετρούν.', en: 'Income, expenses and what is left over. Transfers and opening balances do not count.' },
      { el: 'Τα ίδια, μήνα με τον μήνα.', en: 'The same, month by month.' },
      { el: 'Με την [[Print]] τυπώνετε την αναφορά.', en: '[[Print]] prints the report.' },
      { el: 'Με την [[Export]] παίρνετε κάθε κίνηση της χρονιάς σε αρχείο για Excel, για τον λογιστή.', en: '[[Export]] saves every entry of the year as a file for Excel, for the accountant.' },
    ],
  },
  {
    id: 'forum', pages: ['forum', 'topic'], open: '/forum',
    title: { el: 'Φόρουμ συλλόγων', en: 'The clubs’ forum' },
    intro: { el: 'Εδώ μιλάτε με τους άλλους συλλόγους του ίδιου είδους που χρησιμοποιούν την εφαρμογή, π.χ. για ένα φιλικό ή ένα κοινό τουρνουά. Όλοι στην ομάδα το διαβάζουν· γράφουν ο ιδιοκτήτης και όσοι μπορούν να κάνουν αλλαγές.', en: 'Talk with the other clubs of your kind that use the app, such as about a friendly match or a shared tournament. Everybody in the team reads it; the owner and those who can edit write.' },
    steps: [
      { el: 'Ανοίξτε το [[Forum]] από το μενού. Βλέπετε μόνο συλλόγους του δικού σας είδους, με τα πιο πρόσφατα θέματα πρώτα. Ό,τι γράφουμε εμείς έχει την ένδειξη [[Moderator]].', en: 'Open [[Forum]] from the menu. You only see clubs of your own kind, the latest topics first. What we write is marked [[Moderator]].' },
      { el: 'Πατήστε [[New topic]], γράψτε τίτλο και μήνυμα και πατήστε [[Post topic]]. Φαίνεται με το όνομά σας και του συλλόγου σας.', en: 'Press [[New topic]], give it a title and a message, and press [[Post topic]]. It shows your name and your club’s.' },
      { el: 'Πατήστε ένα θέμα για να το διαβάσετε μαζί με τις απαντήσεις.', en: 'Press a topic to read it with its replies.' },
      { el: 'Γράψτε στο [[Your reply]] και πατήστε [[Reply]].', en: 'Type under [[Your reply]] and press [[Reply]].' },
      { el: 'Ό,τι γράψατε εσείς το αλλάζετε ή το διαγράφετε. Ένα θέμα που έχει απαντήσεις δεν διαγράφεται πια: γράψτε μας αν πρέπει να φύγει. Για να μη φαίνονται τα μέλη σας, μη γράφετε στοιχεία τους εδώ.', en: 'What you wrote you can change or delete. A topic that has replies can no longer be deleted: write to us if it has to go. Keep members’ personal details out of it.' },
    ],
  },
  {
    id: 'kind', pages: [], open: '/settings',
    title: { el: 'Είδος συλλόγου και λειτουργίες', en: 'Kind of club and features' },
    intro: { el: 'Η ίδια εφαρμογή για σκακιστικούς, πολιτιστικούς, πολεμικών τεχνών, μπάντες και χορωδίες, ορειβατικούς και συλλόγους γονέων.', en: 'One app for chess clubs, cultural associations, martial arts schools, bands and choirs, hiking clubs and parents’ associations.' },
    steps: [
      { el: 'Στις Ρυθμίσεις, το [[Kind of club and features]] δείχνει τι είναι ο σύλλογος. Από αυτό εξαρτώνται το εικονίδιο και τα είδη εξοπλισμού και εκδηλώσεων που προτείνονται.', en: 'In Settings, [[Kind of club and features]] shows what your club is. It decides the icon and which kinds of equipment and events are offered.' },
      { el: 'Οι λειτουργίες με [[On]] είναι ανοιχτές. Το μενού δείχνει μόνο αυτές.', en: 'The features marked [[On]] are turned on. The menu shows only those.' },
      { el: 'Το είδος και οι λειτουργίες έρχονται με τη συνδρομή σας. Για αλλαγή γράψτε μας: όταν μια λειτουργία κλείνει, τίποτα δεν διαγράφεται.', en: 'The kind and the features come with your subscription. To change them, write to us: nothing is deleted when a feature is turned off.' },
    ],
  },
  {
    id: 'public', pages: ['club'], open: '/settings',
    title: { el: 'Η δημόσια σελίδα', en: 'The public page' },
    intro: { el: 'Μια σελίδα για μέλη και επισκέπτες, χωρίς σύνδεση: εκδηλώσεις, κατάταξη και τουρνουά. Ποτέ πληρωμές ή στοιχεία επικοινωνίας.', en: 'A page for members and visitors, with no signing in: events, ranking and tournaments. Never payments or contact details.' },
    steps: [
      { el: 'Στις ρυθμίσεις, τσεκάρετε το [[Anyone with the link can open it]].', en: 'In settings, tick [[Anyone with the link can open it]].' },
      { el: 'Γράψτε πότε συναντιέστε και πώς γράφεται κάποιος στον σύλλογο.', en: 'Write when you meet and how to join the club.' },
      { el: 'Πατήστε [[Save public page]].', en: 'Press [[Save public page]].' },
      { el: 'Μοιραστείτε αυτόν τον σύνδεσμο. Η σελίδα ενημερώνεται όσο κάποιος από την ομάδα έχει ανοιχτή την εφαρμογή. Φαίνονται μόνο τα ονόματα όσων συμφώνησαν.', en: 'Share this link. The page is kept up to date while somebody of the team has the app open. Only the names of those who agreed are shown.' },
    ],
  },
  {
    id: 'team', pages: ['join'], open: '/settings',
    title: { el: 'Η ομάδα', en: 'The team' },
    intro: { el: 'Ο ταμίας, ο γραμματέας ή ο προπονητής μπαίνουν με δικό τους λογαριασμό.', en: 'The treasurer, the secretary or the coach sign in with accounts of their own.' },
    steps: [
      { el: 'Γράψτε το email του συνεργάτη.', en: 'Type the email of a colleague.' },
      { el: 'Επιλέξτε αν θα μπορεί να αλλάζει, ή μόνο να βλέπει.', en: 'Choose whether they can make changes, or only look.' },
      { el: 'Πατήστε [[Invite]] και στείλτε του τον σύνδεσμο. Συνδέεται με το ίδιο email και μπαίνει στον σύλλογο.', en: 'Press [[Invite]] and send them the link. They sign in with that email and join the club.' },
    ],
  },
  {
    id: 'backup', pages: [], open: '/settings',
    title: { el: 'Αντίγραφο, γλώσσα, αποσύνδεση', en: 'Copy, language, signing out' },
    intro: { el: 'Κρατήστε αντίγραφο των στοιχείων του συλλόγου, αλλάξτε γλώσσα, αποσυνδεθείτε.', en: 'Keep a copy of the club’s records, switch the language, sign out.' },
    steps: [
      { el: 'Πατήστε [[Download a copy]] πού και πού. Το δωρεάν πρόγραμμα δεν κρατά αντίγραφα ασφαλείας.', en: 'Press [[Download a copy]] now and then. The free plan keeps no backups.' },
      { el: 'Σε κοινόχρηστο υπολογιστή πατήστε [[Sign out]] όταν τελειώσετε.', en: 'On a shared computer, press [[Sign out]] when you are done.' },
      { el: 'Αλλάξτε γλώσσα, ελληνικά ή αγγλικά.', en: 'Switch the language, Greek or English.' },
    ],
  },
  {
    id: 'offline', pages: [],
    title: { el: 'Χωρίς σύνδεση', en: 'Without a connection' },
    intro: { el: 'Η εφαρμογή δουλεύει και χωρίς internet, π.χ. σε αίθουσα αγώνων χωρίς δίκτυο. Οι αλλαγές στέλνονται μόλις επιστρέψει η σύνδεση.', en: 'The app works without the internet too, such as in a playing hall with no network. Changes are sent once the connection is back.' },
    steps: [
      { el: 'Σε κάθε συσκευή που θα χρησιμοποιήσετε, ανοίξτε την εφαρμογή και συνδεθείτε μία φορά με internet. Η σύνδεση στον λογαριασμό θέλει πάντα internet.', en: 'On each device you will use, open the app and sign in once while online. Signing in always needs the internet.' },
      { el: 'Χωρίς σύνδεση εμφανίζεται πάνω το [[Offline]]. Όλα ανοίγουν κανονικά: μέλη, συνδρομές, ταμείο, παρτίδες, ακόμη και τα ζευγάρια του τουρνουά.', en: 'Without a connection, [[Offline]] shows at the top. Everything still opens: members, fees, ledger, games, even the tournament pairings.' },
      { el: 'Ό,τι αλλάζετε μένει στη συσκευή και στέλνεται μόλις συνδεθείτε. Οι άλλοι το βλέπουν μόνο τότε, κι εσείς βλέπετε τις δικές τους αλλαγές μόνο τότε.', en: 'What you change stays on the device and is sent once you are back online. Only then do the others see it, and only then do you see their changes.' },
      { el: 'Αν πατήσετε [[Sign out]] πριν σταλούν οι αλλαγές, η εφαρμογή ρωτά πρώτα: με την αποσύνδεση χάνονται από τη συσκευή.', en: 'If you press [[Sign out]] before the changes are sent, the app asks first: signing out removes them from the device.' },
      { el: 'Η δημόσια σελίδα ενημερώνεται μόνο όσο κάποιος από την ομάδα έχει την εφαρμογή ανοιχτή με σύνδεση.', en: 'The public page is updated only while somebody of the team has the app open and online.' },
      { el: 'Αν δύο άτομα αλλάξουν το ίδιο πράγμα ενώ ο ένας είναι χωρίς σύνδεση, μένει η αλλαγή που στάλθηκε τελευταία.', en: 'If two people change the same thing while one of them is offline, the change sent last is the one that stays.' },
    ],
  },
];
