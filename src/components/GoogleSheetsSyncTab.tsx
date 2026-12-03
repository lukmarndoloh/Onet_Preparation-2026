import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Loader2,
  RefreshCw,
  Upload,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
  buildShareableStudentLink,
  downloadJsonBackup,
  GOOGLE_APPS_SCRIPT_CODE,
  isValidGasWebAppUrl,
  parseJsonBackup,
  type SyncDatabasePayload,
} from '../utils/googleSheetsSync';

interface GoogleSheetsSyncTabProps {
  gasUrl: string;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  syncError: string | null;
  currentData: SyncDatabasePayload;
  onConnectAndPull: (url: string) => Promise<void>;
  onPullFromSheets: () => Promise<void>;
  onPushToSheets: () => Promise<void>;
  onDisconnect: () => void;
  onRestoreBackup: (payload: SyncDatabasePayload) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function GoogleSheetsSyncTab({
  gasUrl,
  isSyncing,
  lastSyncedAt,
  syncError,
  currentData,
  onConnectAndPull,
  onPullFromSheets,
  onPushToSheets,
  onDisconnect,
  onRestoreBackup,
  onNotify,
}: GoogleSheetsSyncTabProps) {
  const [urlInput, setUrlInput] = useState(gasUrl);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showScriptCode, setShowScriptCode] = useState(false);

  useEffect(() => {
    setUrlInput(gasUrl);
  }, [gasUrl]);

  const handleSubmitConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!isValidGasWebAppUrl(trimmed)) {
      onNotify('กรุณากรอก URL ของ Google Apps Script Web App ที่ขึ้นต้นด้วย https://script.google.com/macros/...');
      return;
    }
    await onConnectAndPull(trimmed);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
      setCopiedCode(true);
      onNotify('คัดลอกโค้ด Google Apps Script เรียบร้อยแล้ว');
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      onNotify('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณากดเปิดดูโค้ดแล้วคัดลอกด้วยตนเอง');
    }
  };

  const handleDownloadCodeGs = () => {
    const blob = new Blob([GOOGLE_APPS_SCRIPT_CODE], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Code.gs';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyStudentLink = async () => {
    const link = buildShareableStudentLink(gasUrl);
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      onNotify('คัดลอกลิงก์สำหรับนักเรียนเรียบร้อยแล้ว');
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      onNotify('ไม่สามารถคัดลอกลิงก์ได้');
    }
  };

  const handleUploadBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const parsed = parseJsonBackup(String(evt.target?.result || ''));
        await onRestoreBackup(parsed);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ Backup JSON ได้');
      }
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                gasUrl ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {gasUrl ? <Cloud className="w-6 h-6" /> : <CloudOff className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-extrabold text-slate-900">
                  เชื่อมต่อฐานข้อมูล Google Sheets (Apps Script ฟรี 100%)
                </h2>
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-md border ${
                    gasUrl
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {gasUrl ? 'เชื่อมต่อ Google Sheets แล้ว' : 'ยังไม่ได้เชื่อมต่อ (เก็บเฉพาะในเครื่อง)'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
                ใช้ Google Sheets ของครูเป็นฐานข้อมูลกลาง ข้อสอบ รายชื่อนักเรียน และผลสอบทั้งหมดจะไม่หายเมื่ออัปเดตเว็บ
                และนักเรียนทุกคนที่เข้าผ่าน GitHub Pages จะซิงก์คะแนนมาที่ชีตเดียวกันแบบเรียลไทม์
              </p>
              {lastSyncedAt && (
                <p className="text-xs text-emerald-700 font-semibold mt-1.5">
                  ซิงก์ล่าสุดเมื่อ: {new Date(lastSyncedAt).toLocaleString('th-TH')}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onPullFromSheets}
              disabled={!gasUrl || isSyncing}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-slate-700"
            >
              {isSyncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span>ดึงข้อมูลล่าสุดจาก Sheets</span>
            </button>
            <button
              type="button"
              onClick={onPushToSheets}
              disabled={!gasUrl || isSyncing}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-xs font-bold text-white"
            >
              <Upload className="w-4 h-4" />
              <span>ส่งข้อมูลในเครื่องขึ้น Sheets</span>
            </button>
          </div>
        </div>

        {syncError && (
          <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{syncError}</span>
          </div>
        )}

        {/* URL Connection Form */}
        <form onSubmit={handleSubmitConnect} className="mt-5 pt-5 border-t border-slate-100 space-y-3">
          <label className="block text-xs font-bold text-slate-700">
            วางลิงก์ Google Apps Script Web App URL (ลงท้ายด้วย /exec)
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
            />
            <button
              type="submit"
              disabled={isSyncing}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 shrink-0"
            >
              {isSyncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>บันทึกและเชื่อมต่อ</span>
            </button>
            {gasUrl && (
              <button
                type="button"
                onClick={onDisconnect}
                className="px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold shrink-0"
              >
                ตัดการเชื่อมต่อ
              </button>
            )}
          </div>
        </form>

        {/* Shareable Student Link */}
        {gasUrl && (
          <div className="mt-4 p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-indigo-900">
              <div className="font-extrabold flex items-center gap-1.5">
                <Link2 className="w-4 h-4 text-indigo-600" />
                <span>ลิงก์พร้อมการเชื่อมต่อสำหรับส่งให้นักเรียนบน GitHub Pages</span>
              </div>
              <div className="text-indigo-700 mt-0.5">
                เมื่อนักเรียนเปิดลิงก์นี้ครั้งแรก เบราว์เซอร์จะจำ Google Sheets ของครูให้อัตโนมัติ (หรือตั้งค่า VITE_GAS_WEBAPP_URL ใน GitHub Secrets เพื่อไม่ต้องแนบพารามิเตอร์)
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyStudentLink}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedLink ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์นักเรียน'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Offline Backup / Restore JSON */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-amber-600" />
            <span>สำรองและกู้คืนข้อมูลทั้งระบบด้วยไฟล์ JSON (ใช้ได้ฟรีแม้ไม่ออนไลน์)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            ปัจจุบันมีชุดข้อสอบ {currentData.examSets.length} ชุด • ข้อสอบ {currentData.questions.length} ข้อ • นักเรียน{' '}
            {currentData.students.length} คน • ผลสอบ {currentData.results.length} รายการ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              downloadJsonBackup(currentData);
              onNotify('ดาวน์โหลดไฟล์สำรองข้อมูล JSON เรียบร้อยแล้ว');
            }}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold"
          >
            <Download className="w-4 h-4" />
            <span>ดาวน์โหลด Backup (.json)</span>
          </button>
          <label className="cursor-pointer flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold">
            <Upload className="w-4 h-4" />
            <span>กู้คืนจากไฟล์ Backup (.json)</span>
            <input type="file" accept=".json,application/json" onChange={handleUploadBackupFile} className="hidden" />
          </label>
        </div>
      </div>

      {/* Setup Guide + Apps Script Code */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-slate-900 text-base">
              ขั้นตอนสร้าง Google Apps Script Web App บน Google Sheets ของครู (ทำครั้งเดียว)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              สคริปต์จะสร้าง 5 แท็บให้อัตโนมัติ (examSets, students, questions, results, meta) พร้อมระบบล็อกกันข้อมูลชนกันเวลาเด็กส่งพร้อมกัน
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
            >
              {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedCode ? 'คัดลอกโค้ดแล้ว' : 'คัดลอกโค้ด Code.gs'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCodeGs}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
            >
              <Download className="w-4 h-4" />
              <span>ดาวน์โหลด Code.gs</span>
            </button>
            <button
              type="button"
              onClick={() => setShowScriptCode((v) => !v)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold"
            >
              {showScriptCode ? 'ซ่อนโค้ด' : 'ดูโค้ดทั้งหมด'}
            </button>
          </div>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <li className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="font-extrabold text-indigo-700 mb-1">ขั้นที่ 1: เปิด Google Sheets</div>
            <p className="text-slate-600 leading-relaxed">
              สร้างไฟล์ Google Sheets เปล่าใน Drive ของครู แล้วเข้าเมนู <strong>ส่วนขยาย (Extensions) &gt; Apps Script</strong>
            </p>
          </li>
          <li className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="font-extrabold text-indigo-700 mb-1">ขั้นที่ 2: วางโค้ด Code.gs</div>
            <p className="text-slate-600 leading-relaxed">
              กดปุ่ม <strong>"คัดลอกโค้ด Code.gs"</strong> ด้านบน แล้วนำไปวางทับโค้ดเดิมทั้งหมดใน Apps Script จากนั้นกดบันทึก (Ctrl+S)
            </p>
          </li>
          <li className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="font-extrabold text-indigo-700 mb-1">ขั้นที่ 3: Deploy เป็น Web App</div>
            <p className="text-slate-600 leading-relaxed">
              กด <strong>Deploy &gt; New deployment &gt; Web app</strong> ตั้ง <em>Execute as: Me</em> และ <em>Who has access: Anyone (ทุกคน)</em>
            </p>
          </li>
          <li className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="font-extrabold text-indigo-700 mb-1">ขั้นที่ 4: นำ URL มาวางเชื่อมต่อ</div>
            <p className="text-slate-600 leading-relaxed">
              นำ Web App URL ที่ลงท้ายด้วย <code className="bg-white px-1 rounded">/exec</code> มาวางในช่องด้านบน แล้วกด <strong>ส่งข้อมูลในเครื่องขึ้น Sheets</strong>
            </p>
          </li>
        </ol>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span>
            สำหรับ <strong>GitHub Pages</strong>: แนะนำให้ตั้งค่า <code className="bg-slate-100 px-1 rounded">VITE_GAS_WEBAPP_URL</code> ใน GitHub Secrets เพื่อให้นักเรียนเข้าผ่านลิงก์หลักได้ทันที
          </span>
          <a
            href="https://sheets.new"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-bold"
          >
            <span>สร้าง Google Sheets ใหม่</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {showScriptCode && (
          <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-[11px] leading-relaxed overflow-x-auto max-h-96 font-mono">
            {GOOGLE_APPS_SCRIPT_CODE}
          </pre>
        )}
      </div>
    </div>
  );
}
