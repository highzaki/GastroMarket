import React, { useState } from 'react';
import {
  X,
  HardDrive,
  FileText,
  ExternalLink,
  Trash2,
  RefreshCw,
  ShoppingBag,
  CheckCircle2,
  FolderOpen,
  LogOut,
  UploadCloud,
  FilePlus2,
} from 'lucide-react';
import { useGoogleDrive } from '../context/GoogleDriveContext';
import { GoogleSignInButton } from './GoogleSignInButton';
import { CartItem } from '../types';

interface GoogleDriveModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems?: CartItem[];
}

export const GoogleDriveModal: React.FC<GoogleDriveModalProps> = ({
  isOpen,
  onClose,
  cartItems = [],
}) => {
  const {
    user,
    isAuthenticated,
    isLoggingIn,
    driveFiles,
    isLoadingFiles,
    signIn,
    signOut,
    refreshFiles,
    saveShoppingList,
    requestDeleteFile,
    lastSavedFile,
  } = useGoogleDrive();

  const [isSavingList, setIsSavingList] = useState(false);
  const [listSuccessMsg, setListSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSaveCartList = async () => {
    if (cartItems.length === 0) return;
    setIsSavingList(true);
    try {
      const file = await saveShoppingList('Корзина ГастроМаркет', cartItems);
      setListSuccessMsg(`Список «${file.name}» успешно сохранен на Google Диск!`);
      setTimeout(() => setListSuccessMsg(null), 4000);
    } catch (e: any) {
      console.error(e);
    } finally {
      setIsSavingList(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#143628]/45 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-[#FAF8F4] rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-[#E5DEC9] max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#E5DEC9]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F3EDE2] border border-[#E5DEC9] flex items-center justify-center text-[#143628]">
              <HardDrive className="w-5 h-5 text-[#143628]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-lg font-semibold text-[#143628]">
                  Синхронизация с Google Диском
                </h3>
                {isAuthenticated && (
                  <span className="text-[11px] font-semibold text-[#143628]">
                    · Подключено
                  </span>
                )}
              </div>
              <p className="text-xs text-[#6B746E]">
                Сохранение чеков, списков покупок и архива заказов
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#5C665F] hover:text-[#143628] hover:bg-[#F3EDE2] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4">
          {!isAuthenticated ? (
            /* Not logged in State */
            <div className="p-6 bg-white rounded-3xl border border-[#E5DEC9] text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-3xl bg-[#F3EDE2] border border-[#E5DEC9] flex items-center justify-center">
                <UploadCloud className="w-7 h-7 text-[#143628]" />
              </div>
              <div>
                <h4 className="font-serif text-base font-semibold text-[#143628]">
                  Подключите Google Диск к ГастроМаркету
                </h4>
                <p className="text-xs text-[#5C665F] mt-1 max-w-sm mx-auto leading-relaxed">
                  Автоматически сохраняйте фискальные чеки заказов, экспортируйте списки продуктов и получайте доступ к документам с любого устройства.
                </p>
              </div>

              <div className="pt-2 flex justify-center">
                <GoogleSignInButton
                  onClick={signIn}
                  disabled={isLoggingIn}
                  text={isLoggingIn ? 'Подключение...' : 'Войти через Google'}
                  size="large"
                />
              </div>

              <div className="text-[11px] text-[#6B746E] max-w-xs mx-auto pt-2">
                Файлы будут бережно сохранены в изолированную папку «ГастроМаркет» на вашем личном Google Диске.
              </div>
            </div>
          ) : (
            /* Logged in State */
            <div className="space-y-4">
              {/* User Profile Card */}
              <div className="p-3.5 bg-white rounded-2xl border border-[#E5DEC9] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Пользователь'}
                      className="w-10 h-10 rounded-full border border-[#E5DEC9]"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#143628] text-[#FAF8F4] font-bold text-sm flex items-center justify-center">
                      {user?.displayName ? user.displayName[0] : 'U'}
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-bold text-[#1C241E]">
                      {user?.displayName || 'Пользователь Google'}
                    </div>
                    <div className="text-[11px] text-[#6B746E]">{user?.email}</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={refreshFiles}
                    disabled={isLoadingFiles}
                    className="p-2 rounded-xl text-[#5C665F] hover:text-[#143628] hover:bg-[#F3EDE2] border border-transparent hover:border-[#E5DEC9] transition"
                    title="Обновить файлы"
                  >
                    <RefreshCw className={`w-4 h-4 ${isLoadingFiles ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={signOut}
                    className="p-2 rounded-xl text-[#5C665F] hover:text-rose-600 hover:bg-[#F3EDE2] border border-transparent hover:border-[#E5DEC9] transition"
                    title="Выйти из аккаунта"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Success Notification */}
              {listSuccessMsg && (
                <div className="p-3 bg-[#F3EDE2] border border-[#E5DEC9] text-[#143628] rounded-2xl text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#143628] shrink-0" />
                  <span>{listSuccessMsg}</span>
                </div>
              )}

              {/* Quick Actions Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleSaveCartList}
                  disabled={cartItems.length === 0 || isSavingList}
                  className="p-3 rounded-2xl bg-white hover:bg-[#F3EDE2] border border-[#E5DEC9] text-left transition flex items-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed group"
                >
                  <div className="w-8 h-8 rounded-xl bg-[#F3EDE2] border border-[#E5DEC9] text-[#143628] flex items-center justify-center shrink-0">
                    <FilePlus2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#1C241E]">
                      Сохранить корзину
                    </div>
                    <div className="text-[10px] text-[#6B746E] tabular-nums">
                      {cartItems.length > 0
                        ? `${cartItems.length} позиций в список покупок`
                        : 'Корзина сейчас пуста'}
                    </div>
                  </div>
                </button>

                <div className="p-3 rounded-2xl bg-white border border-[#E5DEC9] flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[#F3EDE2] border border-[#E5DEC9] text-[#D97706] flex items-center justify-center shrink-0">
                    <FolderOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#1C241E]">
                      Папка на Диске
                    </div>
                    <div className="text-[10px] text-[#6B746E]">
                      Google Диск / ГастроМаркет
                    </div>
                  </div>
                </div>
              </div>

              {/* Files List in Drive */}
              <div>
                <div className="flex items-center justify-between pb-2">
                  <span className="text-xs font-bold text-[#143628] tabular-nums">
                    Файлы приложения ({driveFiles.length})
                  </span>
                  <span className="text-[11px] text-[#6B746E]">
                    Авто-синхронизация
                  </span>
                </div>

                {isLoadingFiles ? (
                  <div className="p-8 text-center bg-white rounded-2xl border border-[#E5DEC9]">
                    <RefreshCw className="w-6 h-6 text-[#6B746E] animate-spin mx-auto mb-2" />
                    <div className="text-xs text-[#6B746E]">Загрузка файлов с Google Диска...</div>
                  </div>
                ) : driveFiles.length === 0 ? (
                  <div className="p-8 text-center bg-white rounded-2xl border border-[#E5DEC9] space-y-2">
                    <FileText className="w-8 h-8 text-[#B5AEA0] mx-auto" />
                    <div className="text-xs font-bold text-[#1C241E]">Файлов пока нет</div>
                    <p className="text-[11px] text-[#6B746E] max-w-xs mx-auto">
                      Оплатите заказ или сохраните список покупок, чтобы документ появился на вашем Google Диске.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {driveFiles.map((file) => (
                      <div
                        key={file.id}
                        className="p-3 bg-white rounded-2xl border border-[#E5DEC9] hover:border-[#143628]/40 transition flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-[#F3EDE2] text-[#143628] flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#1C241E] truncate">
                              {file.name}
                            </div>
                            <div className="text-[10px] text-[#6B746E] tabular-nums">
                              {file.modifiedTime
                                ? new Date(file.modifiedTime).toLocaleString('ru-RU', {
                                    day: 'numeric',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : 'Google Диск'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg text-[#5C665F] hover:text-[#143628] hover:bg-[#F3EDE2] transition"
                              title="Открыть в Google Диске"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => requestDeleteFile(file)}
                            className="p-1.5 rounded-lg text-[#7A837C] hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Удалить файл"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="pt-3 border-t border-[#E5DEC9] flex items-center justify-between text-xs text-[#6B746E]">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#143628]" />
            <span>Google Drive API v3</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#F3EDE2] hover:bg-[#EAE1D0] text-[#143628] font-semibold transition"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
};
