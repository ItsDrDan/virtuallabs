/**
 * Virtual Lab Reports receiver (ItsDrDan, 2026-11-27).
 *
 * The CHEM 1A virtual labs send work here:
 *   - kind "vlab-report": a finished lab record (Fire Salt, Volatile Liquid, Exp 5i virtual practical). Each becomes one row
 *     in the "Reports" tab (time, lab, name, email, help used, summary, link to a PDF, raw data as JSON) and one PDF in the
 *     Drive folder "Virtual Lab Reports/<lab name>".
 *   - kind "vlab-file": a student's uploaded files (pre-lab report, post-lab report, notebook photos). Each upload becomes one
 *     row in the "Uploads" tab and the files go to "Virtual Lab Reports/<lab name>/Uploads/<part>". Dr. Dan gets an email
 *     with the links (to NOTIFY_EMAIL in Script properties, or to the account that runs the script).
 *
 * Reading back (for grading tools): GET ?key=<READ_KEY>&lab=<lab>&days=60 lists reports and uploads;
 * GET ?key=<READ_KEY>&file=<Drive file id> returns one uploaded file as base64 (only files inside "Virtual Lab Reports").
 * READ_KEY lives in Project Settings → Script properties, never in this file (this file is public on GitHub).
 *
 * This is deliberately separate from the ItsDrDan Game Stats sheet, which holds no names or emails.
 *
 * Install / update (itsdrdantv@gmail.com account, standalone project "Virtual Lab Reports Receiver"):
 *   1. Paste this whole file over the old code, Save.
 *   2. Run setupReadKey once (pick it next to Run, then press Run). It makes READ_KEY in Script properties and prints it
 *      in the log for the grading tool. (Optional: add NOTIFY_EMAIL in Project Settings → Script properties.)
 *   3. Deploy → Manage deployments → pencil → Version: New version → Deploy, so the /exec URL stays the same.
 *      New permission (sending email) means Google asks you to authorize again. That approval is yours to click.
 */
var SHEET_ID = '1Lo_LMBLEU9dMFzIL59vMxRGLRKM16di6zJiyltXW2oA';   // the "Virtual Lab Reports" sheet (itsdrdantv); empty = bound script
var REPORTS_TAB = 'Reports';
var UPLOADS_TAB = 'Uploads';
var ROOT_FOLDER = 'Virtual Lab Reports';
var MAX_UPLOAD_BYTES = 22 * 1024 * 1024;   // all files in one upload together
var MAX_FILES = 15;
var OK_TYPES = {'application/pdf': 1, 'image/jpeg': 1, 'image/png': 1, 'image/heic': 1, 'image/heif': 1, 'image/webp': 1,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 1, 'application/msword': 1};

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.key != null) {
    if (!keyOk_(p.key)) return json_({ ok: false, error: 'bad key' });
    if (p.file) return fileOut_(p.file);
    return json_({ ok: true, reports: rows_(REPORTS_TAB, p.lab, +p.days || 60), uploads: rows_(UPLOADS_TAB, p.lab, +p.days || 60) });
  }
  return json_({ ok: true, service: 'virtual-lab-reports' });
}

function doPost(e) {
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d && d.kind === 'vlab-file') return upload_(d);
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
      var sh = tab_(REPORTS_TAB, ['time', 'lab', 'name', 'email', 'help used', 'summary', 'pdf', 'data (json)']);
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

// ---------------------------------------------------------------- uploads
function upload_(d) {
  var lab = clean_(d.lab, 60) || 'Virtual lab';
  var part = clean_(d.part, 60) || 'Other';
  var name = clean_(d.name, 80);
  var email = clean_(d.email, 120);
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json_({ ok: false, error: 'name and email required' });
  var files = d.files || [];
  if (!files.length) return json_({ ok: false, error: 'no files' });
  if (files.length > MAX_FILES) return json_({ ok: false, error: 'too many files (most ' + MAX_FILES + ')' });
  var blobs = [], total = 0;
  for (var i = 0; i < files.length; i++) {
    var f = files[i], type = String(f.type || '').toLowerCase();
    if (!OK_TYPES[type]) return json_({ ok: false, error: 'file type not allowed: ' + (f.name || type) });
    var bytes = Utilities.base64Decode(String(f.b64 || ''));
    total += bytes.length;
    if (total > MAX_UPLOAD_BYTES) return json_({ ok: false, error: 'files too large together (most 22 MB)' });
    blobs.push(Utilities.newBlob(bytes, type, clean_(f.name, 120) || ('file' + (i + 1))));
  }
  var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HHmm');
  var receipt = Utilities.getUuid().slice(0, 8).toUpperCase();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  var links = [], ids = [];
  try {
    var dir = sub_(sub_(folder_(lab), 'Uploads'), part);
    blobs.forEach(function (b, k) {
      b.setName(part + ' - ' + name + ' - ' + stamp + ' - ' + (k + 1) + ' - ' + b.getName());
      var file = dir.createFile(b);
      links.push(file.getUrl()); ids.push(file.getId());
    });
    var sh = tab_(UPLOADS_TAB, ['time', 'lab', 'part', 'name', 'email', 'files', 'MB', 'note', 'links', 'file ids', 'receipt']);
    sh.appendRow([new Date(), lab, part, name, email, blobs.length, Math.round(total / 1048576 * 100) / 100,
      clean_(d.note, 1000), links.join('\n'), ids.join(','), receipt]);
  } finally {
    lock.releaseLock();
  }
  notify_(lab, part, name, email, links, clean_(d.note, 1000), receipt);
  return json_({ ok: true, receipt: receipt, files: blobs.length });
}

function notify_(lab, part, name, email, links, note, receipt) {
  try {
    var to = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL') || ownerEmail_();
    if (!to) return;
    MailApp.sendEmail(to, 'New upload: ' + part + ' from ' + name + ' (' + lab + ')',
      name + ' (' + email + ') uploaded their ' + part + ' for ' + lab + '.\nReceipt: ' + receipt + '\n' +
      (note ? '\nTheir note: ' + note + '\n' : '') + '\nFiles:\n' + links.join('\n'), { name: 'Virtual Lab Reports', replyTo: email });
  } catch (err) { /* email is a convenience; the upload is already saved */ }
}

// ---------------------------------------------------------------- reading back (key required)
/** Run once from the editor: makes the private read key (if there is none) and prints it in the execution log. */
function setupReadKey() {
  var props = PropertiesService.getScriptProperties(), k = props.getProperty('READ_KEY');
  if (!k) { k = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); props.setProperty('READ_KEY', k); }
  Logger.log('READ_KEY: ' + k);
  Logger.log('Upload alerts go to: ' + (props.getProperty('NOTIFY_EMAIL') || ownerEmail_()));
}

/** Run once from the editor to check upload alerts: sends one test email to you. */
function testUploadAlert() {
  var to = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL') || ownerEmail_();
  MailApp.sendEmail(to, 'Test: Virtual Lab Reports upload alerts work', 'If you can read this, student uploads will email you here.');
  Logger.log('Sent a test alert to ' + to + '. Emails left today: ' + MailApp.getRemainingDailyQuota());
}

/** The Drive owner's address (Drive access is already granted, so no extra permission is needed). */
function ownerEmail_() {
  try { return DriveApp.getRootFolder().getOwner().getEmail(); } catch (err) { return ''; }
}

function keyOk_(k) {
  var want = PropertiesService.getScriptProperties().getProperty('READ_KEY') || '';
  return want.length >= 24 && String(k) === want;
}

function rows_(tabName, lab, days) {
  var book = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var sh = book.getSheetByName(tabName);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getDataRange().getValues(), head = v[0], out = [], since = Date.now() - days * 86400000;
  for (var r = 1; r < v.length; r++) {
    var t = v[r][0] instanceof Date ? v[r][0].getTime() : 0;
    if (t < since) continue;
    if (lab && String(v[r][1]) !== lab) continue;
    var o = {}; for (var c = 0; c < head.length; c++) o[head[c]] = v[r][c] instanceof Date ? v[r][c].toISOString() : v[r][c];
    out.push(o);
  }
  return out;
}

function fileOut_(id) {
  var file;
  try { file = DriveApp.getFileById(String(id)); } catch (err) { return json_({ ok: false, error: 'no such file' }); }
  if (!insideRoot_(file)) return json_({ ok: false, error: 'not a lab file' });
  var b = file.getBlob();
  return json_({ ok: true, name: file.getName(), mimeType: b.getContentType(), b64: Utilities.base64Encode(b.getBytes()) });
}

function insideRoot_(file) {
  var seen = 0, q = [];
  var ps = file.getParents(); while (ps.hasNext()) q.push(ps.next());
  while (q.length && seen++ < 20) {
    var f = q.shift();
    if (f.getName() === ROOT_FOLDER) return true;
    var up = f.getParents(); while (up.hasNext()) q.push(up.next());
  }
  return false;
}

// ---------------------------------------------------------------- helpers
function tab_(name, head) {
  var book = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var sh = book.getSheetByName(name);
  if (!sh) {
    sh = book.insertSheet(name);
    sh.appendRow(head);
    sh.setFrozenRows(1);
  }
  return sh;
}

function folder_(lab) {
  var roots = DriveApp.getFoldersByName(ROOT_FOLDER);
  var root = roots.hasNext() ? roots.next() : DriveApp.createFolder(ROOT_FOLDER);
  return sub_(root, lab);
}

function sub_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function clean_(v, n) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
