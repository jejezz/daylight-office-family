'use strict';
// File names made from a document title (print copies: the Windows print queue shows the file name as the job name).
const path = require('path');

const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;

// 'Report 2026.docx' -> 'Report 2026' (extension dropped, characters Windows does not allow replaced, no trailing dots or spaces,
// at most `max` characters, never empty, never a reserved device name)
function baseName(title, fallback, max) {
  const p = String(title == null ? '' : title).replace(/\\/g, '/');
  // posix on purpose: on Windows path.basename would take the "a:" of "a:b.docx" for a drive letter
  let b = path.posix.basename(p, path.posix.extname(p));
  b = b.replace(/\s+/g, ' ').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().replace(/[. ]+$/, '');
  if (b.length > (max || 80)) b = b.slice(0, max || 80).replace(/[. ]+$/, '');
  if (!b) b = fallback || 'document';
  if (RESERVED.test(b)) b += '_';
  return b;
}

module.exports = { baseName };
