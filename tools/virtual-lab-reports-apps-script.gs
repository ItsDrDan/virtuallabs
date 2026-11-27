/**
 * Virtual Lab Reports receiver (ItsDrDan, 2026-11-27).
 *
 * The CHEM 1A virtual labs (first one: Fire Salt Activity) send a finished report here when the student taps
 * "Send a copy to Dr. Dan". Each report becomes:
 *   - one row in the "Reports" tab of the spreadsheet this script is bound to (time, lab, name, email, help used,
 *     flame data summary, link to the PDF, the raw data as JSON), and
 *   - one PDF in the Drive folder "Virtual Lab Reports/<lab name>".
 *
 * This is deliberately separate from the ItsDrDan Game Stats sheet, which holds no names or emails.
 *
 * Install (about 5 minutes, in the itsdrdantv@gmail.com account):
 *   1. Create a new Google Sheet named "Virtual Lab Reports".
 *   2. Extensions → Apps Script (or, if that errors with several Google accounts signed in, a new standalone project at
 *      script.google.com with SHEET_ID below set to the sheet's ID). Delete the sample code, paste this whole file, Save.
 *   3. Deploy → New deployment → type "Web app". Execute as: Me. Who has access: Anyone. Deploy.
 *      Google asks you to authorize the script (Sheets + Drive). That approval is yours to click.
 *   4. Copy the Web app URL (ends in /exec). Open it in a browser: it should say {"ok":true,"service":"virtual-lab-reports"}.
 *   5. Paste that URL into REPORT_URL near the top of the lab's <script> (or give it to Claude to do it).
 *   Later edits: Deploy → Manage deployments → pencil → Version: New version, so the URL stays the same.
 */
var SHEET_ID = '1Lo_LMBLEU9dMFzIL59vMxRGLRKM16di6zJiyltXW2oA';   // the "Virtual Lab Reports" sheet (itsdrdantv); empty = bound script
var REPORTS_TAB = 'Reports';
var ROOT_FOLDER = 'Virtual Lab Reports';

function doGet() {
  return json_({ ok: true, service: 'virtual-lab-reports' });
}

function doPost(e) {
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!d || d.kind !== 'vlab-report') return json_({ ok: false, error: 'bad kind' });
    var lab = clean_(d.lab, 60) || 'Virtual lab';
    var name = clean_(d.name, 80);
    var email = clean_(d.email, 120);
    if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json_({ ok: false, error: 'name and email required' });
    var html = String(d.html || '').slice(0, 300000);
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var pdfUrl = '';
      if (html) {
        var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HHmm');
        var page = '<html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;font-size:11pt}' +
          'table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:3px 5px;font-size:10pt;text-align:left}' +
          'h1{font-size:15pt}h2{font-size:12.5pt;margin-top:14px}</style></head><body>' + html + '</body></html>';
        var blob = Utilities.newBlob(page, 'text/html', 'report.html').getAs('application/pdf');
        blob.setName(lab + ' - ' + name + ' - ' + stamp + '.pdf');
        pdfUrl = folder_(lab).createFile(blob).getUrl();
      }
      var sh = tab_();
      sh.appendRow([new Date(), lab, name, email, Number(d.help) || 0, clean_(d.summary, 1000), pdfUrl,
        JSON.stringify(d.data || {}).slice(0, 45000)]);
    } finally {
      lock.releaseLock();
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function tab_() {
  var book = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var sh = book.getSheetByName(REPORTS_TAB);
  if (!sh) {
    sh = book.insertSheet(REPORTS_TAB);
    sh.appendRow(['time', 'lab', 'name', 'email', 'help used', 'summary', 'pdf', 'data (json)']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function folder_(lab) {
  var roots = DriveApp.getFoldersByName(ROOT_FOLDER);
  var root = roots.hasNext() ? roots.next() : DriveApp.createFolder(ROOT_FOLDER);
  var subs = root.getFoldersByName(lab);
  return subs.hasNext() ? subs.next() : root.createFolder(lab);
}

function clean_(v, n) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
