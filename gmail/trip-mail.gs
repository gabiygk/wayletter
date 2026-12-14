/**
 * Finds Japan booking emails in YOUR Gmail and sends a copy to the trip.
 * It runs inside your own Google account. It never deletes, moves or changes an email.
 *
 * 1. Check that your own address from the trip's Mail page is between the quotes below, then save.
 * 2. Run "preview" to see what it would send. Nothing is sent.
 * 3. Run "start" to send those, then check again every hour.
 * Run "stop" to turn it off.
 */
const MY_TRIP_ADDRESS = 'PASTE YOUR ADDRESS HERE';

// Only emails from these companies...
const SENDERS = [
  'united.com', 'delta.com', 'aa.com', 'alaskaair.com', 'hawaiianairlines.com', 'zipair.net', 'ana.co.jp', 'jal.com', 'booking.com', 'airbnb.com', 'agoda.com', 'hotels.com',
  'expedia.com', 'trip.com', 'klook.com', 'smart-ex.jp', 'expy.jp', 'eki-net.com',
];
// ...that mention one of these...
const PLACES = ['Japan', 'Tokyo', 'Nagano', 'Kyoto', 'Osaka', 'Nara', 'Hokkaido', 'Sapporo', 'Hakodate', 'Sendai', 'Haneda', 'Narita', 'HND', 'NRT', 'KIX', 'Shinkansen'];
// ...and have a subject that sounds like a booking.
const SUBJECT = /confirm|itinerar|receipt|e-?ticket|reserv|booking|booked|cancel|chang|予約|きっぷ/i;

const DAYS_BACK = 365;
const MOST_PER_RUN = 20;

/** Lists what would be sent. Sends nothing. */
function preview() {
  const found = findNew_();
  if (!found.length) return console.log('Nothing new found.');
  console.log(`${found.length} email(s) would be sent to the trip:`);
  found.forEach((m) => console.log(`${day_(m)}  ${m.getSubject()}  (${m.getFrom()})`));
}

/** Sends what "preview" showed, then keeps checking every hour. */
function start() {
  checkAddress_();
  stop();
  ScriptApp.newTrigger('sendNew').timeBased().everyHours(1).create();
  sendNew();
  console.log('On. It checks again every hour.');
}

/** Turns off the hourly check. */
function stop() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
}

/** Forgets what was already sent and sends it all again, for example if bookings are missing from the Mail page. */
function sendAgain() {
  checkAddress_();
  const props = PropertiesService.getUserProperties();
  Object.keys(props.getProperties()).filter((k) => k.startsWith('sent_')).forEach((k) => props.deleteProperty(k));
  sendNew();
}

/** The hourly check. You don't need to run this yourself. */
function sendNew() {
  checkAddress_();
  const lock = LockService.getUserLock();
  if (!lock.tryLock(1000)) return;
  try {
    const found = findNew_();
    const now = found.slice(0, MOST_PER_RUN);
    now.forEach((m) => {
      send_(m);
      // Remember it straight away, so it's never sent twice.
      PropertiesService.getUserProperties().setProperty(`sent_${m.getId()}`, '1');
      console.log(`Sent: ${m.getSubject()}`);
    });
    console.log(`${now.length} sent.${found.length > now.length ? ` ${found.length - now.length} more will go next hour.` : ''}`);
  } finally {
    lock.releaseLock();
  }
}

function checkAddress_() {
  if (!/^[^@\s+]+\+[ab]@cloudmailin\.net$/i.test(MY_TRIP_ADDRESS)) {
    throw new Error('Put your own address from the trip\'s Mail page at the top, between the quotes. It has +a or +b before the @.');
  }
}

/** Oldest first, so a later change or cancellation arrives after the booking. */
function findNew_() {
  const sent = PropertiesService.getUserProperties().getProperties();
  const query = `{${SENDERS.map((s) => `from:${s}`).join(' ')}} {${PLACES.join(' ')}} newer_than:${DAYS_BACK}d`;
  const oldest = Date.now() - DAYS_BACK * 864e5;
  const found = [];
  for (let at = 0; at < 500; at += 100) {
    const threads = GmailApp.search(query, at, 100);
    threads.forEach((t) => t.getMessages().forEach((m) => {
      if (!sent[`sent_${m.getId()}`] && !m.isDraft() && !m.isInTrash() && m.getDate() >= oldest && fromCompany_(m.getFrom()) && SUBJECT.test(m.getSubject())) found.push(m);
    }));
    if (threads.length < 100) break;
  }
  return found.sort((a, b) => a.getDate() - b.getDate());
}

function fromCompany_(from) {
  const domain = (from.match(/@([a-z0-9.-]+)>?\s*$/i) || [])[1];
  return !!domain && SENDERS.some((s) => domain.toLowerCase() === s || domain.toLowerCase().endsWith(`.${s}`));
}

const day_ = (m) => Utilities.formatDate(m.getDate(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
const safe_ = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Sends a copy small enough for the trip's mailbox, which takes up to 512 KB. */
function send_(m) {
  const intro = `Originally sent ${day_(m)} by ${m.getFrom()}`;
  const text = m.getPlainBody().slice(0, 50000);
  const html = m.getBody().replace(/<(style|script|head|title)\b[^]*?<\/\1>/gi, ' ').replace(/<!--[^]*?-->/g, '');
  const options = { name: 'Trip mail' };
  // Cutting a page in half could lose the booking, so a huge one goes as plain text only.
  if (html.length < 120000) options.htmlBody = `<p>${safe_(intro)}</p>${html}`;
  const pdf = m.getAttachments({ includeInlineImages: false }).find((a) => a.getContentType() === 'application/pdf' && a.getSize() < 150000);
  if (pdf) options.attachments = [pdf.copyBlob()];
  GmailApp.sendEmail(MY_TRIP_ADDRESS, m.getSubject(), `${intro}\n\n${text}`, options);
}
