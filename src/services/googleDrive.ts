export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  iconLink?: string;
  thumbnailLink?: string;
}

export interface DriveQuota {
  limit?: string;
  usage?: string;
  usageInDrive?: string;
  usageInDriveTrash?: string;
}

const APP_FOLDER_NAME = 'ГастроМаркет';

/**
 * Searches for or creates a folder in Google Drive
 */
export async function getOrCreateFolder(
  accessToken: string,
  folderName: string,
  parentFolderId?: string
): Promise<string> {
  let query = `name = '${folderName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  if (parentFolderId) {
    query += ` and '${parentFolderId}' in parents`;
  }

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!searchRes.ok) {
    const err = await searchRes.text();
    throw new Error(`Ошибка поиска папки Google Диск: ${err}`);
  }

  const searchData = await searchRes.json();
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  // Create folder
  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
      parents: parentFolderId ? [parentFolderId] : undefined,
    }),
  });

  if (!createRes.ok) {
    const err = await createRes.text();
    throw new Error(`Не удалось создать папку «${folderName}» на Google Диске: ${err}`);
  }

  const folderData = await createRes.json();
  return folderData.id;
}

/**
 * Lists files inside a specific folder or all app files
 */
export async function listDriveFiles(
  accessToken: string,
  folderId?: string
): Promise<DriveFile[]> {
  let query = 'trashed = false';
  if (folderId) {
    query += ` and '${folderId}' in parents`;
  }

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      query
    )}&orderBy=modifiedTime desc&pageSize=50&fields=files(id,name,mimeType,modifiedTime,size,webViewLink,iconLink,thumbnailLink)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Ошибка получения файлов Google Диска: ${err}`);
  }

  const data = await res.json();
  return data.files || [];
}

/**
 * Uploads a text file to Google Drive using multipart upload
 */
export async function uploadTextFileToDrive(
  accessToken: string,
  fileName: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8',
  parentFolderId?: string
): Promise<DriveFile> {
  const metadata = {
    name: fileName,
    mimeType: 'text/plain',
    parents: parentFolderId ? [parentFolderId] : undefined,
    description: 'Создано приложением ГастроМаркет Доставка Продуктов',
  };

  const boundary = '-------314159265358979323846';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const multipartRequestBody =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    `Content-Type: ${mimeType}\r\n\r\n` +
    content +
    closeDelimiter;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartRequestBody,
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Ошибка сохранения файла на Google Диск: ${err}`);
  }

  return await res.json();
}

/**
 * Saves a formatted order receipt into the "ГастроМаркет / Электронные чеки" folder
 */
export async function saveOrderReceiptToDrive(
  accessToken: string,
  orderNumber: string,
  receiptContent: string
): Promise<DriveFile> {
  const rootFolderId = await getOrCreateFolder(accessToken, APP_FOLDER_NAME);
  const receiptsFolderId = await getOrCreateFolder(accessToken, 'Электронные чеки', rootFolderId);

  const fileName = `Чек_Заказ_${orderNumber}.txt`;
  return await uploadTextFileToDrive(accessToken, fileName, receiptContent, 'text/plain;charset=utf-8', receiptsFolderId);
}

/**
 * Saves a shopping list into the "ГастроМаркет / Списки покупок" folder
 */
export async function saveShoppingListToDrive(
  accessToken: string,
  listTitle: string,
  listContent: string
): Promise<DriveFile> {
  const rootFolderId = await getOrCreateFolder(accessToken, APP_FOLDER_NAME);
  const listFolderId = await getOrCreateFolder(accessToken, 'Списки покупок', rootFolderId);

  const cleanTitle = listTitle.replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '_');
  const fileName = `Список_${cleanTitle}_${new Date().toLocaleDateString('ru-RU').replace(/\./g, '-')}.txt`;

  return await uploadTextFileToDrive(accessToken, fileName, listContent, 'text/plain;charset=utf-8', listFolderId);
}

/**
 * Permanently deletes a file from Google Drive
 */
export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok && res.status !== 204) {
    const err = await res.text();
    throw new Error(`Не удалось удалить файл из Google Диска: ${err}`);
  }
}

/**
 * Fetches user Google Drive quota
 */
export async function getDriveQuota(accessToken: string): Promise<DriveQuota> {
  const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=storageQuota', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    return {};
  }

  const data = await res.json();
  return data.storageQuota || {};
}
