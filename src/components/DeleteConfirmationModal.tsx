import React from 'react';
import { AlertTriangle, Trash2, X, FileText } from 'lucide-react';
import { useGoogleDrive } from '../context/GoogleDriveContext';

export const DeleteConfirmationModal: React.FC = () => {
  const { fileToDelete, cancelDeleteFile, confirmDeleteFile, isDeleting } = useGoogleDrive();

  if (!fileToDelete) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5 text-rose-600">
            <div className="w-9 h-9 rounded-2xl bg-rose-50 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-rose-600" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">
              Подтверждение удаления
            </h3>
          </div>
          <button
            type="button"
            onClick={cancelDeleteFile}
            className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-4 space-y-3">
          <p className="text-xs text-slate-600 leading-relaxed">
            Вы действительно хотите удалить этот файл с вашего <strong className="text-slate-900">Google Диска</strong>? Это действие нельзя отменить.
          </p>

          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-800 truncate">
                {fileToDelete.name}
              </div>
              <div className="text-[10px] text-slate-400">
                Папка: Google Диск / ГастроМаркет
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={cancelDeleteFile}
            disabled={isDeleting}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition disabled:opacity-50"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={confirmDeleteFile}
            disabled={isDeleting}
            className="px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white shadow-sm flex items-center gap-2 transition disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isDeleting ? 'Удаление...' : 'Да, удалить файл'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
