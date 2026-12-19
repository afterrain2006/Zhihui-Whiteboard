import pptxgen from 'pptxgenjs'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { writeFile, mkdir } from 'node:fs/promises'
await mkdir('tests/tmp', { recursive: true })
const ppt = new pptxgen()
for (let i = 1; i <= 2; i++) {
  const s = ppt.addSlide()
  s.addText('一次函数练习 ' + i, { x: 0.7, y: 1, w: 6, h: 0.6, fontSize: 32, bold: true, color: '2255CC' })
  s.addText('y = 2x + 1', { x: 1.3, y: 2, w: 4, h: 0.6, fontSize: 29 })
}
await ppt.writeFile({ fileName: 'tests/tmp/test.pptx' })
const pdf = await PDFDocument.create()
const f = await pdf.embedFont(StandardFonts.Helvetica)
pdf.addPage([720, 450]).drawText('Find y for x = 2.  y = 2 x + 1', { font: f, x: 44, y: 337, size: 32 })
await writeFile('tests/tmp/test.pdf', await pdf.save())
