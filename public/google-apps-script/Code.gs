// =========================================================================
// Google Apps Script (Code.gs) สำหรับระบบเตรียมสอบ O-NET ม.3
// วิธีติดตั้ง:
// 1. เปิด Google Sheets เปล่าของครู > ส่วนขยาย (Extensions) > Apps Script
// 2. ลบโค้ดเดิมออกทั้งหมด แล้ววางโค้ดนี้ลงไป กดบันทึก (Ctrl+S)
// 3. กด "ทำให้ใช้งานได้ (Deploy)" > "การทำให้ใช้งานได้รายการใหม่ (New deployment)"
// 4. เลือกประเภทเป็น "เว็บแอป (Web app)"
//    - ดำเนินการในชื่อ (Execute as): ฉัน (Me)
//    - ผู้มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)
// 5. กด "ทำให้ใช้งานได้ (Deploy)" และอนุญาตสิทธิ์ แล้วคัดลอก Web App URL (/exec)
// =========================================================================

var TABS = {
  META: 'meta',
  EXAM_SETS: 'examSets',
  STUDENTS: 'students',
  QUESTIONS: 'questions',
  RESULTS: 'results',
};

var HEADERS = {
  meta: ['key', 'value'],
  examSets: ['id', 'category', 'year', 'title', 'description'],
  students: ['id', 'studentCode', 'name', 'classroom', 'number'],
  questions: [
    'id',
    'subject',
    'examSetId',
    'type',
    'standard',
    'difficultyTarget',
    'question',
    'optionsJson',
    'correctAnswer',
    'pairsJson',
    'template',
    'blanksJson',
    'explanation',
    'extraJson',
  ],
  results: [
    'id',
    'studentId',
    'subject',
    'examSetId',
    'date',
    'score',
    'total',
    'percentage',
    'timeSpentSec',
    'detailsJson',
    'examSnapshotJson',
  ],
};

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getOrCreateTab(ss, name) {
  var headers = HEADERS[name];
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function safeJsonParse(val, fallback) {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val !== 'string') return val;
  try {
    return JSON.parse(val);
  } catch (e) {
    return fallback;
  }
}

function toStringCell(val) {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

function safeJsonCell(obj, maxChars) {
  var limit = maxChars || 48000;
  var str = JSON.stringify(obj || []);
  if (str.length <= limit) return str;
  if (Array.isArray(obj)) {
    var compact = obj.map(function (item) {
      if (!item || typeof item !== 'object') return item;
      var copy = {};
      for (var k in item) {
        if (k !== 'explanation') copy[k] = item[k];
      }
      return copy;
    });
    var compactStr = JSON.stringify(compact);
    if (compactStr.length <= limit) return compactStr;
  }
  return '[]';
}

function writeTableRows(sheet, headers, rows, textCols) {
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, Math.max(headers.length, sheet.getLastColumn())).clearContent();
  }
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  sheet.setFrozenRows(1);

  if (rows.length > 0) {
    if (textCols && textCols.length > 0) {
      for (var c = 0; c < textCols.length; c++) {
        sheet.getRange(2, textCols[c], rows.length, 1).setNumberFormat('@');
      }
    }
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  }
}

function readMeta(ss) {
  var sheet = getOrCreateTab(ss, TABS.META);
  var lastRow = sheet.getLastRow();
  var meta = {};
  if (lastRow > 1) {
    var values = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
    for (var i = 0; i < values.length; i++) {
      var k = toStringCell(values[i][0]).trim();
      if (k) meta[k] = toStringCell(values[i][1]);
    }
  }
  return meta;
}

function setMetaInitialized(ss) {
  var sheet = getOrCreateTab(ss, TABS.META);
  var nowIso = new Date().toISOString();
  writeTableRows(
    sheet,
    HEADERS.meta,
    [
      ['initialized', 'true'],
      ['updatedAt', nowIso],
    ],
    [1, 2]
  );
  return nowIso;
}

function readAllData(ss) {
  var examSetSheet = getOrCreateTab(ss, TABS.EXAM_SETS);
  var studentSheet = getOrCreateTab(ss, TABS.STUDENTS);
  var questionSheet = getOrCreateTab(ss, TABS.QUESTIONS);
  var resultSheet = getOrCreateTab(ss, TABS.RESULTS);
  var meta = readMeta(ss);

  var hasExistingRows =
    examSetSheet.getLastRow() > 1 ||
    studentSheet.getLastRow() > 1 ||
    questionSheet.getLastRow() > 1 ||
    resultSheet.getLastRow() > 1;
  var initialized = meta.initialized === 'true' || hasExistingRows;

  var examSets = [];
  if (examSetSheet.getLastRow() > 1) {
    var setRows = examSetSheet.getRange(2, 1, examSetSheet.getLastRow() - 1, HEADERS.examSets.length).getValues();
    for (var i = 0; i < setRows.length; i++) {
      var r = setRows[i];
      if (!toStringCell(r[0]).trim()) continue;
      examSets.push({
        id: toStringCell(r[0]).trim(),
        category: toStringCell(r[1]).trim() || 'real_onet',
        year: toStringCell(r[2]).trim() || '2569',
        title: toStringCell(r[3]),
        description: toStringCell(r[4]),
      });
    }
  }

  var students = [];
  if (studentSheet.getLastRow() > 1) {
    var stuRows = studentSheet.getRange(2, 1, studentSheet.getLastRow() - 1, HEADERS.students.length).getValues();
    for (var j = 0; j < stuRows.length; j++) {
      var sr = stuRows[j];
      if (!toStringCell(sr[0]).trim()) continue;
      students.push({
        id: toStringCell(sr[0]).trim(),
        studentCode: toStringCell(sr[1]).trim(),
        name: toStringCell(sr[2]),
        classroom: toStringCell(sr[3]).trim() || 'ม.3/1',
        number: Number(sr[4]) || j + 1,
      });
    }
  }

  var questions = [];
  if (questionSheet.getLastRow() > 1) {
    var qCols = Math.min(HEADERS.questions.length, Math.max(13, questionSheet.getLastColumn()));
    var qRows = questionSheet.getRange(2, 1, questionSheet.getLastRow() - 1, qCols).getValues();
    for (var k = 0; k < qRows.length; k++) {
      var qr = qRows[k];
      if (!toStringCell(qr[0]).trim()) continue;
      var qType = toStringCell(qr[3]).trim() || 'mc';
      var qItem = {
        id: toStringCell(qr[0]).trim(),
        subject: toStringCell(qr[1]).trim() || 'math',
        examSetId: toStringCell(qr[2]).trim(),
        type: qType,
        standard: toStringCell(qr[4]),
        difficultyTarget: toStringCell(qr[5]) || 'ปานกลาง',
        question: toStringCell(qr[6]),
        explanation: toStringCell(qr[12]),
      };
      if (qType === 'mc') {
        qItem.options = safeJsonParse(qr[7], ['ก', 'ข', 'ค', 'ง']);
        qItem.correctAnswer = Number(qr[8] || 0);
      } else if (qType === 'dnd') {
        qItem.pairs = safeJsonParse(qr[9], []);
      } else if (qType === 'dropdown') {
        qItem.template = toStringCell(qr[10]);
        qItem.blanks = safeJsonParse(qr[11], []);
      }
      var extraMeta = qCols >= 14 ? safeJsonParse(qr[13], null) : null;
      if (extraMeta && typeof extraMeta === 'object') {
        if (extraMeta.itemNumber !== undefined) qItem.itemNumber = extraMeta.itemNumber;
        if (extraMeta.maxScore !== undefined) qItem.maxScore = extraMeta.maxScore;
        if (extraMeta.numericAnswer !== undefined) qItem.numericAnswer = extraMeta.numericAnswer;
        if (extraMeta.numericTolerance !== undefined) qItem.numericTolerance = extraMeta.numericTolerance;
        if (Array.isArray(extraMeta.trueFalseItems)) qItem.trueFalseItems = extraMeta.trueFalseItems;
        if (Array.isArray(extraMeta.orderItems)) qItem.orderItems = extraMeta.orderItems;
        if (Array.isArray(extraMeta.complexOptions)) qItem.complexOptions = extraMeta.complexOptions;
        if (Array.isArray(extraMeta.essayParts)) qItem.essayParts = extraMeta.essayParts;
      }
      questions.push(qItem);
    }
  }

  var results = [];
  if (resultSheet.getLastRow() > 1) {
    var rRows = resultSheet.getRange(2, 1, resultSheet.getLastRow() - 1, HEADERS.results.length).getValues();
    for (var m = 0; m < rRows.length; m++) {
      var rr = rRows[m];
      if (!toStringCell(rr[0]).trim()) continue;
      var snap = safeJsonParse(rr[10], undefined);
      results.push({
        id: toStringCell(rr[0]).trim(),
        studentId: toStringCell(rr[1]).trim(),
        subject: toStringCell(rr[2]).trim(),
        examSetId: toStringCell(rr[3]).trim(),
        date: toStringCell(rr[4]),
        score: Number(rr[5] || 0),
        total: Number(rr[6] || 0),
        percentage: Number(rr[7] || 0),
        timeSpentSec: Number(rr[8] || 0),
        details: safeJsonParse(rr[9], []),
        examSnapshot: Array.isArray(snap) && snap.length > 0 ? snap : undefined,
      });
    }
  }

  return {
    ok: true,
    initialized: initialized,
    updatedAt: meta.updatedAt || '',
    examSets: examSets,
    students: students,
    questions: questions,
    results: results,
  };
}

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || 'load';
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (action === 'ping') {
      return jsonResponse({ ok: true, message: 'ONET M.3 Sheets API Ready' });
    }
    return jsonResponse(readAllData(ss));
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var bodyText = (e && e.postData && e.postData.contents) || '{}';
    var payload = JSON.parse(bodyText);
    var action = payload.action || 'saveAll';
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'appendResult' && payload.result) {
      var resultSheet = getOrCreateTab(ss, TABS.RESULTS);
      var r = payload.result;
      var row = [
        toStringCell(r.id),
        toStringCell(r.studentId),
        toStringCell(r.subject),
        toStringCell(r.examSetId),
        toStringCell(r.date),
        Number(r.score || 0),
        Number(r.total || 0),
        Number(r.percentage || 0),
        Number(r.timeSpentSec || 0),
        safeJsonCell(r.details || []),
        r.examSnapshot ? safeJsonCell(r.examSnapshot) : '',
      ];
      resultSheet.appendRow(row);
      var updatedAtAppend = setMetaInitialized(ss);
      return jsonResponse({ ok: true, updatedAt: updatedAtAppend });
    }

    var examSetRows = (payload.examSets || []).map(function (s) {
      return [
        toStringCell(s.id),
        toStringCell(s.category),
        toStringCell(s.year),
        toStringCell(s.title),
        toStringCell(s.description),
      ];
    });
    writeTableRows(getOrCreateTab(ss, TABS.EXAM_SETS), HEADERS.examSets, examSetRows, [1, 3]);

    var studentRows = (payload.students || []).map(function (st) {
      return [
        toStringCell(st.id),
        toStringCell(st.studentCode),
        toStringCell(st.name),
        toStringCell(st.classroom),
        Number(st.number || 1),
      ];
    });
    writeTableRows(getOrCreateTab(ss, TABS.STUDENTS), HEADERS.students, studentRows, [1, 2, 4]);

    var questionRows = (payload.questions || []).map(function (q) {
      var extraPayload = {};
      if (q.itemNumber !== undefined) extraPayload.itemNumber = q.itemNumber;
      if (q.maxScore !== undefined) extraPayload.maxScore = q.maxScore;
      if (q.numericAnswer !== undefined) extraPayload.numericAnswer = q.numericAnswer;
      if (q.numericTolerance !== undefined) extraPayload.numericTolerance = q.numericTolerance;
      if (q.trueFalseItems) extraPayload.trueFalseItems = q.trueFalseItems;
      if (q.orderItems) extraPayload.orderItems = q.orderItems;
      if (q.complexOptions) extraPayload.complexOptions = q.complexOptions;
      if (q.essayParts) extraPayload.essayParts = q.essayParts;
      var hasExtra = Object.keys(extraPayload).length > 0;
      return [
        toStringCell(q.id),
        toStringCell(q.subject),
        toStringCell(q.examSetId),
        toStringCell(q.type || 'mc'),
        toStringCell(q.standard),
        toStringCell(q.difficultyTarget || 'ปานกลาง'),
        toStringCell(q.question),
        q.options ? safeJsonCell(q.options) : '',
        q.correctAnswer !== undefined && q.correctAnswer !== null ? Number(q.correctAnswer) : '',
        q.pairs ? safeJsonCell(q.pairs) : '',
        toStringCell(q.template),
        q.blanks ? safeJsonCell(q.blanks) : '',
        toStringCell(q.explanation),
        hasExtra ? safeJsonCell(extraPayload) : '',
      ];
    });
    writeTableRows(getOrCreateTab(ss, TABS.QUESTIONS), HEADERS.questions, questionRows, [1, 3, 14]);

    var resultRows = (payload.results || []).map(function (resItem) {
      return [
        toStringCell(resItem.id),
        toStringCell(resItem.studentId),
        toStringCell(resItem.subject),
        toStringCell(resItem.examSetId),
        toStringCell(resItem.date),
        Number(resItem.score || 0),
        Number(resItem.total || 0),
        Number(resItem.percentage || 0),
        Number(resItem.timeSpentSec || 0),
        safeJsonCell(resItem.details || []),
        resItem.examSnapshot ? safeJsonCell(resItem.examSnapshot) : '',
      ];
    });
    writeTableRows(getOrCreateTab(ss, TABS.RESULTS), HEADERS.results, resultRows, [1, 2, 4, 5]);

    var updatedAt = setMetaInitialized(ss);
    return jsonResponse({ ok: true, updatedAt: updatedAt });
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (e) {}
  }
}
