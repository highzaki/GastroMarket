import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User } from 'firebase/auth';
import {
  initAuth,
  googleSignIn,
  logout,
  getAccessToken,
  setAccessTokenInMemory,
} from '../services/firebaseAuth';
import {
  DriveFile,
  DriveQuota,
  listDriveFiles,
  saveOrderReceiptToDrive,
  saveShoppingListToDrive,
  deleteDriveFile,
  getDriveQuota,
  getOrCreateFolder,
} from '../services/googleDrive';
import { Order, CartItem } from '../types';
import { useCurrency } from './CurrencyContext';

interface GoogleDriveContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoggingIn: boolean;
  driveFiles: DriveFile[];
  isLoadingFiles: boolean;
  driveQuota: DriveQuota | null;
  lastSavedFile: DriveFile | null;
  signIn: () => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshFiles: () => Promise<void>;
  saveReceipt: (order: Order) => Promise<DriveFile>;
  saveShoppingList: (title: string, items: CartItem[]) => Promise<DriveFile>;
  requestDeleteFile: (file: DriveFile) => void;
  // Modal for destructive deletion confirmation
  fileToDelete: DriveFile | null;
  cancelDeleteFile: () => void;
  confirmDeleteFile: () => Promise<void>;
  isDeleting: boolean;
}

const GoogleDriveContext = createContext<GoogleDriveContextType | undefined>(undefined);

export const GoogleDriveProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { formatPrice } = useCurrency();
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveFile[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [driveQuota, setDriveQuota] = useState<DriveQuota | null>(null);
  const [lastSavedFile, setLastSavedFile] = useState<DriveFile | null>(null);

  // Destructive delete confirmation state
  const [fileToDelete, setFileToDelete] = useState<DriveFile | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Load files from Google Drive
  const refreshFiles = useCallback(async () => {
    const token = await getAccessToken();
    if (!token) return;

    setIsLoadingFiles(true);
    try {
      // Find "ГастроМаркет" root folder ID
      const folderId = await getOrCreateFolder(token, 'ГастроМаркет');
      const files = await listDriveFiles(token, folderId);

      // Also get files inside subfolders (Чеки, Списки)
      const subfolders = files.filter(
        (f) => f.mimeType === 'application/vnd.google-apps.folder'
      );
      let allFiles: DriveFile[] = files.filter(
        (f) => f.mimeType !== 'application/vnd.google-apps.folder'
      );

      for (const sub of subfolders) {
        const subFiles = await listDriveFiles(token, sub.id);
        allFiles = [...allFiles, ...subFiles];
      }

      setDriveFiles(allFiles);

      // Quota
      const quota = await getDriveQuota(token);
      setDriveQuota(quota);
    } catch (err) {
      console.error('Ошибка загрузки файлов с Google Диска:', err);
    } finally {
      setIsLoadingFiles(false);
    }
  }, []);

  // Listen to auth changes
  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, token) => {
        setUser(currentUser);
        setAccessTokenInMemory(token);
        refreshFiles();
      },
      () => {
        setUser(null);
        setAccessTokenInMemory(null);
        setDriveFiles([]);
      }
    );

    return () => unsubscribe();
  }, [refreshFiles]);

  const signIn = async (): Promise<boolean> => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setAccessTokenInMemory(result.accessToken);
        await refreshFiles();
        return true;
      }
      return false;
    } catch (error) {
      console.error('Ошибка авторизации через Google:', error);
      return false;
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setDriveFiles([]);
    setDriveQuota(null);
    setLastSavedFile(null);
  };

  // Save an order receipt
  const saveReceipt = async (order: Order): Promise<DriveFile> => {
    let token = await getAccessToken();
    if (!token) {
      const signedIn = await signIn();
      if (!signedIn) throw new Error('Требуется авторизация в Google');
      token = await getAccessToken();
      if (!token) throw new Error('Токен доступа Google отсутствует');
    }

    // Build receipt text
    const lines: string[] = [
      '==================================================',
      '               ГАСТРОМАРКЕТ ДИСК                  ',
      '      ЭЛЕКТРОННЫЙ КАССОВЫЙ ЧЕК ЗАКАЗА             ',
      '==================================================',
      `Номер заказа:   ${order.orderNumber}`,
      `Дата и время:   ${new Date(order.createdAt).toLocaleString('ru-RU')}`,
      `Статус:         ОПЛАЧЕНО КАРТОЙ (3D-Secure)`,
      `Получатель:     ${order.recipientName || 'Покупатель'}`,
      `Телефон:        ${order.recipientPhone || '—'}`,
      `Адрес доставки: г. ${order.address.city}, ${order.address.street} ${order.address.house}, кв. ${order.address.apartment || '—'}`,
      '--------------------------------------------------',
      'СОСТАВ ЗАКАЗА:',
      ...order.items.map(
        (item, idx) =>
          `${idx + 1}. ${item.product.name} (${item.product.weight}) x${item.quantity} — ${formatPrice(
            item.product.price * item.quantity
          )}`
      ),
      '--------------------------------------------------',
      `Подытог:        ${formatPrice(order.subtotal)}`,
      `Доставка:       ${order.deliveryFee === 0 ? 'Бесплатно' : formatPrice(order.deliveryFee)}`,
      order.discount > 0 ? `Скидка:        -${formatPrice(order.discount)}` : '',
      `ИТОГО:          ${formatPrice(order.total)}`,
      '--------------------------------------------------',
      'ФИСКАЛЬНЫЕ ДАННЫЕ:',
      'ФН: 9960440301928374',
      'ФД: 00048192',
      'ФП: 3829104928',
      'СНО: ОСН (НДС 20% включен)',
      '==================================================',
      'Сохранено автоматически в Google Диск из ГастроМаркет',
    ].filter(Boolean);

    const receiptContent = lines.join('\n');
    const uploaded = await saveOrderReceiptToDrive(token, order.orderNumber, receiptContent);
    setLastSavedFile(uploaded);
    await refreshFiles();
    return uploaded;
  };

  // Save shopping list
  const saveShoppingList = async (title: string, items: CartItem[]): Promise<DriveFile> => {
    let token = await getAccessToken();
    if (!token) {
      const signedIn = await signIn();
      if (!signedIn) throw new Error('Требуется авторизация в Google');
      token = await getAccessToken();
      if (!token) throw new Error('Токен доступа Google отсутствует');
    }

    const lines: string[] = [
      '==================================================',
      `       СПИСОК ПОКУПОК: ${title.toUpperCase()}      `,
      '            Сервис «ГастроМаркет»                 ',
      '==================================================',
      `Дата составления: ${new Date().toLocaleString('ru-RU')}`,
      `Количество наименований: ${items.length}`,
      '--------------------------------------------------',
      'ТОВАРЫ К ПОКУПКЕ:',
      ...items.map(
        (item, idx) =>
          `[ ] ${idx + 1}. ${item.product.name} — ${item.quantity} шт. (${formatPrice(
            item.product.price * item.quantity
          )})`
      ),
      '--------------------------------------------------',
      `Примерная сумма: ${formatPrice(
        items.reduce((acc, i) => acc + i.product.price * i.quantity, 0)
      )}`,
      '==================================================',
    ];

    const content = lines.join('\n');
    const uploaded = await saveShoppingListToDrive(token, title, content);
    setLastSavedFile(uploaded);
    await refreshFiles();
    return uploaded;
  };

  // Destructive delete flow
  const requestDeleteFile = (file: DriveFile) => {
    setFileToDelete(file);
  };

  const cancelDeleteFile = () => {
    setFileToDelete(null);
  };

  const confirmDeleteFile = async () => {
    if (!fileToDelete) return;
    const token = await getAccessToken();
    if (!token) return;

    setIsDeleting(true);
    try {
      await deleteDriveFile(token, fileToDelete.id);
      setDriveFiles((prev) => prev.filter((f) => f.id !== fileToDelete.id));
      if (lastSavedFile?.id === fileToDelete.id) {
        setLastSavedFile(null);
      }
      setFileToDelete(null);
    } catch (err) {
      console.error('Ошибка удаления файла:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <GoogleDriveContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoggingIn,
        driveFiles,
        isLoadingFiles,
        driveQuota,
        lastSavedFile,
        signIn,
        signOut: handleSignOut,
        refreshFiles,
        saveReceipt,
        saveShoppingList,
        requestDeleteFile,
        fileToDelete,
        cancelDeleteFile,
        confirmDeleteFile,
        isDeleting,
      }}
    >
      {children}
    </GoogleDriveContext.Provider>
  );
};

export const useGoogleDrive = (): GoogleDriveContextType => {
  const context = useContext(GoogleDriveContext);
  if (!context) {
    throw new Error('useGoogleDrive must be used within a GoogleDriveProvider');
  }
  return context;
};
