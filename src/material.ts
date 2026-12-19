import { uid, type Item, type Ref } from './protocol'
async function pdfPage(file: File, page: number) {
  const pdf = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdf.GlobalWorkerOptions.workerSrc = worker.default
  const doc = await pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
    cMapUrl: '/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/standard_fonts/',
    wasmUrl: '/wasm/',
  }).promise
  try {
    if (page > doc.numPages || page < 1) throw Error('这份 PDF 共 ' + doc.numPages + ' 页，请重新选择。')
    const pg = await doc.getPage(page),
      base = pg.getViewport({ scale: 1 })
    const viewport = pg.getViewport({ scale: 2000 / Math.max(base.width, base.height) })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await pg.render({ canvas, viewport }).promise
    const text = await pg.getTextContent()
    const refs: Ref[] = []
    for (const part of text.items) {
      if (!('str' in part) || !part.str.trim()) continue
      const [x, y] = viewport.convertToViewportPoint(part.transform[4], part.transform[5])
      const h = part.height * viewport.scale
      refs.push({
        text: part.str.trim(),
        x: x / viewport.width,
        y: (y - h * 0.87) / viewport.height,
        w: (part.width * viewport.scale) / viewport.width,
        h: (h * 1.12) / viewport.height,
      })
      if (refs.length >= 280) break
    }
    return { src: canvas.toDataURL('image/png'), refs }
  } finally {
    await doc.destroy()
  }
}
async function powerPoint(file: File, page: number) {
  const r = await fetch('/api/slide?page=' + page, {
    method: 'POST',
    headers: { 'X-Zhihui': '1' },
    body: file,
  })
  const data = await r.json()
  if (!r.ok) throw Error(data.error)
  return data as { src: string; refs: Ref[] }
}
export async function material(file: File, page: number, large: boolean): Promise<Item> {
  if (file.size > 64 * 1024 * 1024) throw Error('文件超过 64 MB，请先提取要讲解的一部分。')
  const ext = file.name.split('.').pop()?.toLowerCase()
  const picture = ['png', 'jpg', 'jpeg', 'webp', 'bmp'].includes(ext || '')
  if (!picture && ext !== 'pptx' && ext !== 'pdf') throw Error('请选择 PPTX、PDF、PNG、JPG 或 WebP。')
  if (!Number.isInteger(page) || page < 1) throw Error('页码必须是正整数。')
  const data =
    ext === 'pptx'
      ? await powerPoint(file, page)
      : ext === 'pdf'
        ? await pdfPage(file, page)
        : { src: URL.createObjectURL(file), refs: [] as Ref[] }
  const img = new Image()
  let src = data.src
  try {
    img.src = src
    await img.decode()
    if (picture) {
      const out = document.createElement('canvas')
      const scale = Math.min(1, 2200 / Math.max(img.width, img.height))
      out.width = img.width * scale
      out.height = img.height * scale
      out.getContext('2d')!.drawImage(img, 0, 0, out.width, out.height)
      src = out.toDataURL('image/png')
    }
  } finally {
    if (picture) URL.revokeObjectURL(data.src)
  }
  const refWidth = large ? 1072 : 505,
    refHeight = large ? 605 : 467
  const s = Math.min(refWidth / img.width, refHeight / img.height)
  const w = img.width * s,
    h = img.height * s,
    refs = data.refs || []
  return {
    id: 'me_' + uid(),
    owner: 'me',
    type: 'image',
    layer: -4,
    x: (large ? 560 : 285) - w * 0.5,
    y: (large ? 325 : 330) - h * 0.5,
    w,
    h,
    title: file.name + (picture ? '' : ' · ' + page),
    sourceText: refs
      .map((a) => a.text)
      .join('\n')
      .slice(0, 5000),
    refs,
    src,
  }
}
