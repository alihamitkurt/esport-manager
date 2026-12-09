import React, { useMemo, useRef, useState } from 'react';
import { Download, FileUp, Upload, X } from 'lucide-react';
import {
  BulkPlayerImportRow,
  DuplicateImportStrategy,
  isOtherGameSelection,
  parseBulkPlayerImport,
} from '../services/bulkPlayerImport';
import { downloadTextFile, exportTournamentBackupJson } from '../services/exportService';
import { EsportsDatabase } from '../types/esports';
import { getTodayIsoDate } from '../utils/date';

interface BulkPlayerImportModalProps {
  isOpen: boolean;
  db: EsportsDatabase;
  onClose: () => void;
  onImport: (
    rows: BulkPlayerImportRow[],
    strategy: DuplicateImportStrategy
  ) => { created: number; updated: number; skipped: number };
}

const rowStatusLabels = {
  new: 'Yeni Oyuncu',
  duplicate: 'Mükerrer',
  invalid: 'Hatalı Satır',
} as const;

const rowStatusClasses = {
  new: 'border-emerald-800 bg-emerald-950/50 text-emerald-300',
  duplicate: 'border-amber-800 bg-amber-950/50 text-amber-200',
  invalid: 'border-bozok-primary/35 bg-bozok-primary/10 text-bozok-primary',
} as const;

export const BulkPlayerImportModal: React.FC<BulkPlayerImportModalProps> = ({
  isOpen,
  db,
  onClose,
  onImport,
}) => {
  const [text, setText] = useState('');
  const [strategy, setStrategy] = useState<DuplicateImportStrategy>('skip');
  const [fileError, setFileError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const rows = useMemo(
    () => parseBulkPlayerImport(text, db.players),
    [text, db.players]
  );
  const newCount = rows.filter((row) => row.status === 'new').length;
  const duplicateCount = rows.filter((row) => row.status === 'duplicate').length;
  const invalidCount = rows.filter((row) => row.status === 'invalid').length;

  if (!isOpen) return null;

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    setImportError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const contents = await file.text();
      setText(contents);
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Dosya okunamadı.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleImport = () => {
    setImportError(null);
    try {
      onImport(rows, strategy);
      setText('');
      setStrategy('skip');
      onClose();
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Oyuncular içe aktarılamadı.');
    }
  };

  const handleDownloadBackup = () => {
    const backup = exportTournamentBackupJson(db);
    downloadTextFile(
      `esports-manager-yedek-${getTodayIsoDate()}.json`,
      backup,
      'application/json;charset=utf-8'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-player-import-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-xl border border-zinc-800 bg-[#14161d] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
          <div>
            <h2 id="bulk-player-import-title" className="text-base font-semibold text-zinc-100">
              Toplu Oyuncu İçe Aktarma
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Tek sütunda kullanıcı adlarını veya Google Forms dahil virgül/sekme ayrımlı oyuncu verilerini yapıştırın.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="İçe aktarmayı kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800">
            <FileUp className="h-3.5 w-3.5" />
            CSV / TXT Dosyası Seç
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
              onChange={handleFileSelected}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            Önce JSON Yedeği İndir
          </button>
        </div>

        {fileError && (
          <div role="alert" className="mt-2 text-xs text-bozok-primary">{fileError}</div>
        )}

        <textarea
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setImportError(null);
          }}
          placeholder={'Kullanıcı Adı,Gerçek İsim,Discord Adı,Oyun Adı,Oyun İçi Kullanıcı Adı,Rank,Optimi ID\nAyaz,Ayaz Demir,ayaz#1234,Valorant,Ayaz#TR1,Elmas,OPT-123'}
          rows={5}
          className="mt-3 w-full resize-y rounded-lg border border-zinc-700 bg-[#0d0f14] p-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-bozok-primary focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3 text-xs">
            <span className="text-emerald-300">Yeni: {newCount}</span>
            <span className="text-amber-200">Mükerrer: {duplicateCount}</span>
            <span className="text-bozok-primary">Hatalı: {invalidCount}</span>
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-300">
            Mükerrer kayıtlar:
            <select
              value={strategy}
              onChange={(event) => setStrategy(event.target.value as DuplicateImportStrategy)}
              className="rounded-lg border border-zinc-700 bg-[#0d0f14] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-bozok-primary focus:outline-none"
            >
              <option value="skip">Atla</option>
              <option value="update">Dolu alanları güncelle</option>
            </select>
          </label>
        </div>

        <div className="mt-3 min-h-0 flex-1 overflow-auto rounded-lg border border-zinc-800">
          {rows.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              Önizlemeyi görmek için oyuncu verisi yapıştırın veya CSV/TXT dosyası seçin.
            </div>
          ) : (
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-[#101218] text-zinc-400">
                <tr>
                  <th className="px-3 py-2 font-medium">Satır</th>
                  <th className="px-3 py-2 font-medium">Durum</th>
                  <th className="px-3 py-2 font-medium">Kullanıcı Adı</th>
                  <th className="px-3 py-2 font-medium">Gerçek İsim</th>
                  <th className="px-3 py-2 font-medium">Discord</th>
                  <th className="px-3 py-2 font-medium">Oyun / Oyun İçi Ad / Rank / Puan / Optimi ID</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.rowNumber} className="border-t border-zinc-800/80">
                    <td className="px-3 py-2 text-zinc-500">{row.rowNumber}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex rounded border px-2 py-1 ${rowStatusClasses[row.status]}`}>
                        {row.status === 'duplicate'
                          ? `${rowStatusLabels.duplicate} - ${strategy === 'skip' ? 'Atlanacak' : 'Güncellenecek'}`
                          : rowStatusLabels[row.status]}
                      </span>
                      {row.error && <div className="mt-1 max-w-48 text-[10px] text-bozok-primary">{row.error}</div>}
                    </td>
                    <td className="max-w-48 truncate px-3 py-2 font-medium text-zinc-100">{row.nickname || '—'}</td>
                    <td className="max-w-48 truncate px-3 py-2 text-zinc-300">{row.realName || '—'}</td>
                    <td className="max-w-40 truncate px-3 py-2 text-zinc-400">{row.discord || '—'}</td>
                    <td className="px-3 py-2 text-zinc-400">
                      {isOtherGameSelection(row.gameName)
                        ? 'Oyun seçilmedi'
                        : [
                            row.gameName,
                            row.inGameName,
                            row.rank,
                            row.score && `Puan: ${row.score}`,
                            row.optimiId && `Optimi ID: ${row.optimiId}`,
                          ]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {importError && (
          <div role="alert" className="mt-3 rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 p-3 text-xs text-bozok-primary">
            {importError}
          </div>
        )}

        <div className="mt-4 flex justify-end gap-2 border-t border-zinc-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            İptal
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={newCount + (strategy === 'update' ? duplicateCount : 0) === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-bozok-primary text-[#11100b] px-3.5 py-2 text-xs font-medium text-white hover:bg-bozok-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            İçe Aktar
          </button>
        </div>
      </div>
    </div>
  );
};
