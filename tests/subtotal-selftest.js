// Runs inside the spreadsheet editor frame (app/main.js --selftest, driven by tools/subtotal-check.js). Body of an async function
// that gets `api` (Asc.editor). Uses only exported names: the builder API (AscBuilder.Cell.Api) to write and read cells and the
// Data > Subtotal calls of engine patch sdkjs/0006. Returns {steps: [{name, ok, got}], save: true}; the saved file is checked
// afterwards (outline levels have no reading function in the API).
var B = AscBuilder.Cell.Api;
var ws = B.GetActiveSheet();
var steps = [];
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var cell = function (a) { var r = ws.GetRange(a); var f = r.GetFormula(); return f && f.charAt(0) === '=' ? f + ' -> ' + r.GetValue() : String(r.GetValue()); };
var col = function (letter, from, to) { var out = []; for (var i = from; i <= to; i++) out.push(cell(letter + i)); return out; };
var check = function (name, got, want) { steps.push({ name: name, ok: JSON.stringify(got) === JSON.stringify(want), got: got, want: want }); };

var data = [['지역', '품목', '금액'], ['서울', 'a', 10], ['서울', 'b', 20], ['부산', 'c', 5], ['부산', 'd', 7], ['부산', 'e', 1], ['대구', 'f', 100]];
for (var r = 0; r < data.length; r++) for (var c = 0; c < 3; c++) ws.GetRange('ABC'.charAt(c) + (r + 1)).SetValue(data[r][c]);
ws.GetRange('E5').SetValue('beside'); // a cell beside the list moves down with the inserted rows (whole rows)
ws.GetRange('A9').SetValue('under'); // and so does content under the list
await sleep(200);
var before = { a: col('A', 1, 9), c: col('C', 1, 9) };

ws.GetRange('B3').Select();
var p = api.asc_getSubtotal();
check('dialog props', p && [p.r1, p.c1, p.r2, p.c2, p.columns, p.groupBy, p.cols, p.hasSubtotals], [0, 0, 6, 2, ['지역', '품목', '금액'], 0, [2], false]);

var settings = { r1: 0, c1: 0, r2: 6, c2: 2, groupBy: 0, func: 9, cols: [2], replace: true, label: '%1 요약', grandLabel: '총합계' };
var res = api.asc_setSubtotal(settings);
await sleep(300);
check('set result', res, { ok: true });
var afterSum = {
  a: col('A', 1, 13),
  c: col('C', 1, 11),
};
check('labels after Sum', afterSum.a, ['지역', '서울', '서울', '서울 요약', '부산', '부산', '부산', '부산 요약', '대구', '대구 요약', '총합계', '', 'under']);
check('formulas after Sum', afterSum.c, ['금액', '10', '20', '=SUBTOTAL(9,C2:C3) -> 30', '5', '7', '1', '=SUBTOTAL(9,C5:C7) -> 13', '100',
  '=SUBTOTAL(9,C9:C9) -> 100', '=SUBTOTAL(9,C2:C10) -> 143']);
check('whole rows moved (E column)', [cell('E5'), cell('E6'), cell('A13')], ['', 'beside', 'under']);

api.asc_Undo();
await sleep(300);
check('one undo restores the list', { a: col('A', 1, 9), c: col('C', 1, 9) }, before);
api.asc_Redo();
await sleep(300);
check('redo applies it again', col('C', 1, 11), afterSum.c);

// running again with "replace" swaps the rows instead of adding more
ws.GetRange('A1').Select();
p = api.asc_getSubtotal();
check('second run sees the subtotals', p && [p.r1, p.r2, p.hasSubtotals], [0, 10, true]);
res = api.asc_setSubtotal({ r1: p.r1, c1: p.c1, r2: p.r2, c2: p.c2, groupBy: 0, func: 3, cols: [2], replace: true, label: '%1 개수', grandLabel: '전체 개수' });
await sleep(300);
check('replace with Count', col('A', 1, 13), ['지역', '서울', '서울', '서울 개수', '부산', '부산', '부산', '부산 개수', '대구', '대구 개수', '전체 개수', '', 'under']);
check('Count formulas', [cell('C4'), cell('C11')], ['=SUBTOTAL(3,C2:C3) -> 2', '=SUBTOTAL(3,C2:C10) -> 6']);

// Remove All
res = api.asc_removeSubtotal({ r1: 0, c1: 0, r2: 10, c2: 2 });
await sleep(300);
check('remove all', [res, col('A', 1, 9), col('C', 1, 7)], [{ removed: true }, before.a, before.c.slice(0, 7)]);

// the interface: Data tab button (web-apps/0006) and the dialog it opens, closed with Cancel (changes nothing)
var btn = document.querySelector('#slot-btn-subtotal button');
check('Data tab has the Subtotal button', !!btn && btn.textContent.trim().length > 0, true);
ws.GetRange('A2').Select();
SSE.getController('DataTab').onSubtotal();
var dlg = null;
for (var w = 0; w < 40 && !dlg; w++) { await sleep(250); dlg = document.querySelector('#subtotal-dlg-columns') && document.querySelector('#subtotal-dlg-columns').closest('.asc-window'); }
check('dialog opens with the list columns', dlg && [dlg.querySelectorAll('#subtotal-dlg-columns .list-item').length,
  dlg.querySelectorAll('#subtotal-dlg-columns input[type=checkbox]:checked').length, !!dlg.querySelector('.dlg-btn[result=remove]')], [3, 1, true]);
check('dialog texts', dlg && [btn.textContent.trim(), dlg.querySelector('.header .title').textContent.trim()], ['부분합', '부분합']);
dlg && dlg.querySelector('.dlg-btn[result=cancel]').click();
await sleep(300);
check('cancel leaves the sheet as it was', col('A', 1, 9), before.a);

// final state for the saved file: Sum again
ws.GetRange('A2').Select();
p = api.asc_getSubtotal();
api.asc_setSubtotal({ r1: p.r1, c1: p.c1, r2: p.r2, c2: p.c2, groupBy: 0, func: 9, cols: [2], replace: true, label: '%1 요약', grandLabel: '총합계' });
await sleep(300);
check('final state', col('A', 1, 11), afterSum.a.slice(0, 11));
return { steps: steps, save: true };
