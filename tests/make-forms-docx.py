"""Makes a .docx with form controls (text, checkbox, dropdown, combo box; the ones with <w:formPr> become fillable PDF fields) for tests.

Usage: python tests/make-forms-docx.py <out.docx>
"""
import zipfile, sys
W='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"'
# x2t sizes a content control (= a PDF field) from its content: width = the text, height = the font size. So the test form pads the
# text with no-break spaces and uses bigger fonts; real forms made with the Forms tab of the editor have sizes the author sets.
NB = ' '
def sdt(pr, txt, sz=None): return f'<w:sdt><w:sdtPr>{pr}</w:sdtPr><w:sdtContent><w:r>' + (f'<w:rPr><w:sz w:val="{sz}"/><w:szCs w:val="{sz}"/></w:rPr>' if sz else '') + f'<w:t xml:space="preserve">{txt}</w:t></w:r></w:sdtContent></w:sdt>'
def p(x): return f'<w:p>{x}</w:p>'
def run(t): return f'<w:r><w:t xml:space="preserve">{t}</w:t></w:r>'
body = ''.join([
 p(run('A plain text: ')+sdt('<w:alias w:val="t1"/><w:tag w:val="t1"/><w:id w:val="1"/><w:text/>','hello')),
 p(run('B checkbox: ')+sdt('<w:id w:val="2"/><w:formPr w:key="Chk"/><w14:checkbox><w14:checked w14:val="0"/></w14:checkbox>','X', 44)),
 p(run('C dropdown: ')+sdt('<w:id w:val="3"/><w:formPr w:key="Drop"/><w:dropDownList><w:listItem w:displayText="One" w:value="1"/><w:listItem w:displayText="Two" w:value="2"/></w:dropDownList>','One' + NB * 14, 28)),
 p(run('D combo: ')+sdt('<w:id w:val="4"/><w:formPr w:key="Combo"/><w:comboBox><w:listItem w:displayText="Alpha item" w:value="a"/><w:listItem w:displayText="Bravo item" w:value="b"/></w:comboBox>','Alpha item' + NB * 10, 28)),
 p(run('E legacy: ')+'<w:r><w:fldChar w:fldCharType="begin"><w:ffData><w:name w:val="leg"/><w:enabled/><w:textInput/></w:ffData></w:fldChar></w:r><w:r><w:instrText> FORMTEXT </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>legacy</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>'),
 p(run('F form-key text: ')+sdt('<w:id w:val="6"/><w:text/><w:formPr w:key="Name" w:required="1"/>','name' + NB * 18, 28)),
])
doc=f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document {W}><w:body>{body}<w:sectPr/></w:body></w:document>'
ct='<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'
rels='<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
with zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml',ct); z.writestr('_rels/.rels',rels); z.writestr('word/document.xml',doc)
