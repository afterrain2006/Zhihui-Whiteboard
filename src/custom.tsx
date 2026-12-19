import { useEffect, useRef, useState } from 'react'
import type { Item } from './protocol'
// Model code runs only in a short-lived worker inside an opaque-origin frame.
// No HTML returned by that worker is mounted. The parent only paints a small list of canvas primitives.
const frameHTML = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; connect-src 'none'; form-action 'none'; base-uri 'none'"><script>
let worker,timer,url;
function stop(){if(worker)worker.terminate();clearTimeout(timer);if(url)URL.revokeObjectURL(url)}
onmessage=e=>{
 if(e.source!==parent||typeof e.data.code!=='string')return;
 stop();
 const out=(value,error)=>{stop();parent.postMessage({value,error},'*')};
 const src='"use strict";self.onmessage=function(e){const v=e.data;postMessage((function(){\\n'+e.data.code+'\\n})())}';
 try{
   url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
   worker=new Worker(url);
   worker.onerror=()=>out(null,'绘图代码有误');
   worker.onmessage=ev=>{if(!Array.isArray(ev.data)||ev.data.length>500)return out(null,'请返回至多 500 个图元');out(ev.data.map(a=>Array.isArray(a)?a.slice(0,10).map(x=>typeof x==='number'?x:typeof x==='string'?x.slice(0,100):null):[]),'')};
   timer=setTimeout(()=>out(null,'绘图超时'),750);
   worker.postMessage(e.data.v)
 }catch{out(null,'此浏览器无法启动隔离组件')}
}
</script>`
const color = (v: string) => (/^#[\da-f]{6}$/i.test(v) ? v : '#6e52db')
const val = (v: any) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(-1500, Math.min(1500, v)) : 0
export function CustomView({ n }: { n: Item }) {
  const frame = useRef<HTMLIFrameElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const [ok, ready] = useState(false),
    [error, setError] = useState('')
  useEffect(() => {
    const receive = (ev: MessageEvent) => {
      if (!frame.current || ev.source !== frame.current.contentWindow) return
      if (ev.data?.error) return setError(ev.data.error)
      if (!Array.isArray(ev.data?.value)) return
      setError('')
      const ctx = canvas.current?.getContext('2d')
      if (!ctx) return
      ctx.setTransform(2, 0, 0, 2, 0, 0)
      ctx.clearRect(0, 0, 500, 400)
      for (const a of ev.data.value) {
        const [cmd, x, y, z, u] = [a[0], ...a.slice(1).map(val)]
        ctx.lineCap = 'round'
        ctx.beginPath()
        if (cmd === 'circle') {
          ctx.fillStyle = color(a[4])
          ctx.arc(x, y, Math.abs(z), 0, Math.PI * 2)
          ctx.fill()
        }
        if (cmd === 'rect') {
          ctx.fillStyle = color(a[5])
          ctx.fillRect(x, y, z, u)
        }
        if (cmd === 'line') {
          ctx.strokeStyle = color(a[5])
          ctx.lineWidth = Math.min(42, Math.abs(val(a[6])) || 3)
          ctx.moveTo(x, y)
          ctx.lineTo(z, u)
          ctx.stroke()
        }
        if (cmd === 'text') {
          ctx.font = String(Math.max(10, Math.min(68, u || 24))) + 'px Microsoft YaHei, sans-serif'
          ctx.fillStyle = color(a[5])
          ctx.fillText(String(a[3]), x, y, 490)
        }
      }
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [])
  useEffect(() => {
    if (!ok) return
    const id = setTimeout(
      () => frame.current?.contentWindow?.postMessage({ v: n.value, code: n.code }, '*'),
      45,
    )
    return () => clearTimeout(id)
  }, [ok, n.value, n.code])
  return (
    <div className="custom-result">
      <iframe
        ref={frame}
        hidden
        sandbox="allow-scripts"
        title="隔离的绘图计算"
        srcDoc={frameHTML}
        onLoad={() => ready(true)}
      />
      <canvas ref={canvas} width={1000} height={800} />
      {error && <span>{error}</span>}
    </div>
  )
}
export const customExample = {
  topic: '单摆与摆角',
  draw: [
    { type: 'clear' },
    { type: 'text', slot: 'title', id: 'title', text: '单摆的摆角' },
    { type: 'write', slot: 'formula', id: 'q', text: '摆球沿着圆弧运动' },
    {
      type: 'text',
      slot: 'left',
      id: 'note',
      text: '拖动滑块，让摆球从竖直线的一侧摆到另一侧。观察绳长和摆角各有什么变化。',
    },
    {
      type: 'custom',
      id: 'pendulum',
      title: '摆角实验',
      slot: 'right',
      min: -60,
      max: 60,
      value: 30,
      step: 1,
      label: 'θ',
      code: "const a=v*Math.PI/180,x=250+235*Math.sin(a),y=55+235*Math.cos(a);const p=[['line',180,55,320,55,'#29314b',9],['line',250,55,250,319,'#b1bace',2]];for(let i=-60;i<=60;i+=3){let b=i*Math.PI/180;p.push(['circle',250+235*Math.sin(b),55+235*Math.cos(b),2,'#aaa0eb']);}return [...p,['line',250,55,x,y,'#484367',4],['circle',250,55,7,'#7156de'],['circle',x,y,23,'#7250de'],['text',173,376,'摆角  '+v+'°',27,'#312251']];",
    },
  ],
  say: [
    { focus: 'pendulum', text: '这是一个自定义的小实验。点“运行组件”后调节摆角。' },
    '当角度是 0° 时，球在最低点。想想看，摆线长度发生变化了吗？',
  ],
}
