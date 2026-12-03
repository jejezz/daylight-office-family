# One sheet (Korean name) with 200 x 5 filled cells and print area A1:C20, for tools/print-area-check.js.
# Usage: python make-print-area-xlsx.py <out.xlsx>
import sys
import openpyxl

wb = openpyxl.Workbook()
ws = wb.active
ws.title = '시트1'  # "sheet 1" in Korean: the ref in the print options then carries a quoted non-ASCII sheet name
for r in range(1, 201):
    for c in range(1, 6):
        ws.cell(r, c, 'R%dC%d' % (r, c))
ws.print_area = 'A1:C20'
wb.save(sys.argv[1])
