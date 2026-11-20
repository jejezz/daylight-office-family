'use strict';
// Texts of the themed dialogs, in the UI language of the settings (same set of languages as the start page and the About window).
// A language without a translation gets English. Translations other than Korean / English are not reviewed by native speakers.
// Placeholders: {file}, {code} (see fill()).
const EN = {
  ok: 'OK', cancel: 'Cancel', close: 'Close',
  unsavedMessage: 'You have unsaved changes.',
  unsavedDetail: 'If you close without saving, your changes will be lost.',
  discard: 'Don’t save', save: 'Save',
  saveFailedMessage: 'Could not save.',
  saveFailedDetail: 'The window was not closed. Try saving again.',
  openFailedMessage: 'Could not open the file.',
  printFailedMessage: 'Could not print.',
  printFailedDetail: 'The document could not be converted to PDF (code {code}).',
  fileMissingMessage: 'File not found.',
  fileMissingDetail: '{file}\n\nThe file may have been moved or deleted.',
  removeFromList: 'Remove from list',
  notSupportedMessage: 'This feature is not supported yet.',
};
const TEXTS = {
  ko: {
    ok: '확인', cancel: '취소', close: '닫기',
    unsavedMessage: '저장하지 않은 변경 사항이 있습니다.', unsavedDetail: '저장하지 않고 닫으면 변경 사항이 사라집니다.',
    discard: '저장 안 함', save: '저장',
    saveFailedMessage: '저장하지 못했습니다.', saveFailedDetail: '창을 닫지 않았습니다. 다시 저장해 보세요.',
    openFailedMessage: '파일을 열 수 없습니다.',
    printFailedMessage: '인쇄하지 못했습니다.', printFailedDetail: 'PDF 변환에 실패했습니다. (코드 {code})',
    fileMissingMessage: '파일을 찾을 수 없습니다.', fileMissingDetail: '{file}\n\n파일이 이동했거나 삭제되었을 수 있습니다.',
    removeFromList: '목록에서 제거',
    notSupportedMessage: '이 기능은 아직 지원하지 않습니다.',
  },
  en: EN,
  ja: {
    ok: 'OK', cancel: 'キャンセル', close: '閉じる',
    unsavedMessage: '保存されていない変更があります。', unsavedDetail: '保存せずに閉じると、変更内容は失われます。',
    discard: '保存しない', save: '保存',
    saveFailedMessage: '保存できませんでした。', saveFailedDetail: 'ウィンドウは閉じていません。もう一度保存してください。',
    openFailedMessage: 'ファイルを開けません。',
    printFailedMessage: '印刷できませんでした。', printFailedDetail: 'PDF への変換に失敗しました (コード {code})。',
    fileMissingMessage: 'ファイルが見つかりません。', fileMissingDetail: '{file}\n\nファイルが移動または削除された可能性があります。',
    removeFromList: '一覧から削除',
    notSupportedMessage: 'この機能にはまだ対応していません。',
  },
  zh: {
    ok: '确定', cancel: '取消', close: '关闭',
    unsavedMessage: '有未保存的更改。', unsavedDetail: '如果不保存就关闭，更改将会丢失。',
    discard: '不保存', save: '保存',
    saveFailedMessage: '无法保存。', saveFailedDetail: '窗口未关闭。请重试保存。',
    openFailedMessage: '无法打开文件。',
    printFailedMessage: '无法打印。', printFailedDetail: 'PDF 转换失败 (代码 {code})。',
    fileMissingMessage: '找不到文件。', fileMissingDetail: '{file}\n\n文件可能已被移动或删除。',
    removeFromList: '从列表中移除',
    notSupportedMessage: '尚不支持此功能。',
  },
  de: {
    ok: 'OK', cancel: 'Abbrechen', close: 'Schließen',
    unsavedMessage: 'Es gibt nicht gespeicherte Änderungen.', unsavedDetail: 'Wenn Sie ohne Speichern schließen, gehen die Änderungen verloren.',
    discard: 'Nicht speichern', save: 'Speichern',
    saveFailedMessage: 'Speichern nicht möglich.', saveFailedDetail: 'Das Fenster wurde nicht geschlossen. Versuchen Sie es erneut.',
    openFailedMessage: 'Die Datei kann nicht geöffnet werden.',
    printFailedMessage: 'Drucken nicht möglich.', printFailedDetail: 'Die PDF-Konvertierung ist fehlgeschlagen (Code {code}).',
    fileMissingMessage: 'Datei nicht gefunden.', fileMissingDetail: '{file}\n\nDie Datei wurde möglicherweise verschoben oder gelöscht.',
    removeFromList: 'Aus der Liste entfernen',
    notSupportedMessage: 'Diese Funktion wird noch nicht unterstützt.',
  },
  fr: {
    ok: 'OK', cancel: 'Annuler', close: 'Fermer',
    unsavedMessage: 'Des modifications n’ont pas été enregistrées.', unsavedDetail: 'Si vous fermez sans enregistrer, vos modifications seront perdues.',
    discard: 'Ne pas enregistrer', save: 'Enregistrer',
    saveFailedMessage: 'Enregistrement impossible.', saveFailedDetail: 'La fenêtre n’a pas été fermée. Réessayez d’enregistrer.',
    openFailedMessage: 'Impossible d’ouvrir le fichier.',
    printFailedMessage: 'Impossible d’imprimer.', printFailedDetail: 'La conversion en PDF a échoué (code {code}).',
    fileMissingMessage: 'Fichier introuvable.', fileMissingDetail: '{file}\n\nLe fichier a peut-être été déplacé ou supprimé.',
    removeFromList: 'Retirer de la liste',
    notSupportedMessage: 'Cette fonction n’est pas encore prise en charge.',
  },
  es: {
    ok: 'Aceptar', cancel: 'Cancelar', close: 'Cerrar',
    unsavedMessage: 'Hay cambios sin guardar.', unsavedDetail: 'Si cierra sin guardar, se perderán los cambios.',
    discard: 'No guardar', save: 'Guardar',
    saveFailedMessage: 'No se pudo guardar.', saveFailedDetail: 'La ventana no se cerró. Intente guardar de nuevo.',
    openFailedMessage: 'No se puede abrir el archivo.',
    printFailedMessage: 'No se pudo imprimir.', printFailedDetail: 'Error al convertir a PDF (código {code}).',
    fileMissingMessage: 'Archivo no encontrado.', fileMissingDetail: '{file}\n\nEs posible que el archivo se haya movido o eliminado.',
    removeFromList: 'Quitar de la lista',
    notSupportedMessage: 'Esta función aún no es compatible.',
  },
  ru: {
    ok: 'OK', cancel: 'Отмена', close: 'Закрыть',
    unsavedMessage: 'Есть несохранённые изменения.',
    unsavedDetail: 'Если закрыть без сохранения, изменения будут потеряны.',
    discard: 'Не сохранять', save: 'Сохранить',
    saveFailedMessage: 'Не удалось сохранить.',
    saveFailedDetail: 'Окно не закрыто. Попробуйте сохранить ещё раз.',
    openFailedMessage: 'Не удалось открыть файл.',
    printFailedMessage: 'Не удалось выполнить печать.',
    printFailedDetail: 'Не удалось преобразовать в PDF (код {code}).',
    fileMissingMessage: 'Файл не найден.',
    fileMissingDetail: '{file}\n\nВозможно, файл был перемещён или удалён.',
    removeFromList: 'Удалить из списка',
    notSupportedMessage: 'Эта функция пока не поддерживается.',
  },
};
// settings language code ('ko-KR', 'zh-CN', 'de-DE' ...) -> key of TEXTS; anything unknown (and traditional Chinese) -> 'en'
function langKey(code) {
  const c = String(code || '').toLowerCase();
  if (/^zh/.test(c)) return /^zh-(tw|hk|mo)|hant/.test(c) ? 'en' : 'zh';
  const k = c.slice(0, 2);
  return Object.prototype.hasOwnProperty.call(TEXTS, k) ? k : 'en';
}
function textsFor(code) { return Object.assign({}, EN, TEXTS[langKey(code)]); }
// replaces {name} placeholders; unknown names stay as they are
function fill(s, vars) { return String(s).replace(/\{([a-zA-Z]+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(vars || {}, k) ? String(vars[k]) : m)); }

module.exports = { TEXTS, EN, langKey, textsFor, fill };
