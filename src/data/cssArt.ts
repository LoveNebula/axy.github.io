// The gallery, lab and standalone HTML all use these same layer rules.
export const artNames = {
  bloom:'琉璃花窗', wave:'潮汐曲线', spiral:'时空隧道', orbit:'行星轨迹',
  silk:'极光丝带', prism:'折纸风车', moon:'月相序列', coral:'珊瑚枝',
  vinyl:'唱片纹路', stairs:'悬浮阶梯', radar:'星图雷达', bubbles:'浮光气泡',
}

export type Artwork = keyof typeof artNames
type Recipe = [string, string, string, string]
export const recipes: Record<Artwork, Recipe> = {
  bloom:['transform-origin','让花瓣围绕同一个端点旋转，调整扭角改变花心的疏密。',
    'width:26%;height:45%;bottom:50%;transform-origin:50% 100%;border-radius:100% 0 100% 0;background:linear-gradient(35deg,transparent,var(--ink));mix-blend-mode:screen;',
    'rotate:calc(var(--turn) + 28deg);border-radius:0 100% 0 100%;scale:.8;'],
  wave:['border-radius','错开每个椭圆的起点，连成一条呼吸的波浪。',
    'width:75%;height:37%;border:1.5px solid var(--ink);border-radius:50%;rotate:calc(var(--turn) / 9 - 24deg);translate:0 12%;',
    'translate:0 -25%;scale:1 .42;'],
  spiral:['scale','将圆角方框逐级缩小，观察旋转和缩放形成的纵深。',
    'width:70%;aspect-ratio:1;border:2px solid var(--ink);border-radius:19%;scale:calc(1 - var(--p) * .88);rotate:calc(var(--turn) / 3);',
    'rotate:calc(var(--turn) / 2 + 45deg);border-radius:45%;'],
  orbit:['offset-path','沿椭圆路径移动光点，用负延迟分散它们的起点。',
    'width:4%;aspect-ratio:1;border-radius:50%;background:var(--ink);box-shadow:0 0 14px var(--ink);offset-path:ellipse(39% 24% at 50% 50%);offset-anchor:center;offset-distance:calc(var(--p) * 100%);rotate:0deg;',
    'offset-distance:calc(100% + var(--p) * 100%);scale:1.55;'],
  silk:['mix-blend-mode','细长的渐变光束叠在一起，重叠处自然变亮。',
    'width:12%;height:76%;left:calc(7% + 76% * var(--p));background:linear-gradient(transparent,var(--ink),transparent);mix-blend-mode:screen;filter:blur(6px);rotate:calc(var(--turn) / 8 - 35deg);',
    'translate:0 -12%;scale:1.4 .6;rotate:16deg;'],
  prism:['clip-path','裁出三角形，再用不对称的旋转中心折成风车。',
    'width:42%;height:42%;left:50%;top:8%;transform-origin:left bottom;clip-path:polygon(0 100%,45% 0,100% 65%);background:linear-gradient(60deg,#11182b,var(--ink));',
    'clip-path:polygon(0 100%,15% 35%,80% 10%);rotate:calc(var(--turn) + 22deg);'],
  moon:['mask-image','用偏心圆遮罩挖出月牙，改变缺口的位置。',
    'width:16%;aspect-ratio:1;left:calc(7% + var(--p) * 76%);border-radius:50%;background:var(--ink);mask-image:radial-gradient(circle at 72% 30%, transparent 46%, black 47%);',
    'translate:0 -120%;rotate:calc(var(--turn) + 90deg);'],
  coral:['sin()','正弦函数改变枝条长度，波峰数量随扭角变化。',
    'bottom:18%;width:2.4%;left:calc(9% + var(--p) * 82%);height:40%;height:calc(42% + 22% * sin(var(--turn) * 2));border-radius:99px;background:linear-gradient(var(--ink),transparent);rotate:0deg;transform-origin:bottom;',
    'scale:1 .45;rotate:10deg;'],
  vinyl:['repeating-conic-gradient','锥形渐变穿过径向遮罩，留下断续的同心圆。',
    'width:84%;aspect-ratio:1;border-radius:50%;scale:calc(.16 + var(--p) * .84);background:repeating-conic-gradient(var(--ink),transparent 33deg,var(--ink) 60deg);mask:radial-gradient(closest-side,transparent 93%,black 94%);',
    'rotate:calc(var(--turn) + 180deg);'],
  stairs:['perspective','用透视和三维旋转将平面卡片层叠成立体台阶。',
    'width:48%;height:28%;top:calc(7% + var(--p) * 60%);background:linear-gradient(130deg,var(--ink),#142443);border:1px solid var(--ink);border-radius:14%;rotate:0deg;transform:perspective(320px) rotateX(60deg) rotateZ(calc(var(--turn) / 12));',
    'translate:14% -20%;'],
  radar:['box-shadow','从中心向外投射渐变光束，在末端点亮星点。',
    'height:2px;width:40%;left:50%;transform-origin:left;background:linear-gradient(90deg,transparent,var(--ink));box-shadow:6px 0 5px var(--ink);scale:calc(.45 + var(--p) * .55) 1;',
    'rotate:calc(var(--turn) + 90deg);opacity:.3;'],
  bubbles:['radial-gradient','分层径向渐变模拟透明球体上的高光和反射。',
    'width:20%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 28% 24%,white,transparent 12%),radial-gradient(transparent 35%,var(--ink) 75%);transform:translateX(145%);',
    'transform:translateX(65%) scale(1.4);rotate:calc(var(--turn) + 36deg);'],
}
export interface ArtSettings { design: Artwork; hue:number; layers:number; twist:number; period:number; paused:boolean }
export const initialArt: ArtSettings = { design:'bloom', hue:164, layers:14, twist:360, period:6, paused:false }
export function artStyle(s:ArtSettings, name:string) {
  const [,,base,end] = recipes[s.design]
  const motion = s.design === 'orbit' ? 'linear infinite' : 'ease-in-out infinite alternate'
  return `.${name} {
  position: relative; display: grid; place-items: center;
  width: 100%; height: 100%; min-height: 160px; overflow: hidden;
  isolation: isolate; container-type: inline-size; background: radial-gradient(ellipse, hsl(${s.hue} 52% 17%), #070e21 78%);
}
.${name} > div {
  display: grid; place-items: center; position: absolute;
  ${s.design==='orbit'?'rotate: '+(s.twist-360)+'deg;':''}
  height: 98%; height: min(98%, 98cqw); aspect-ratio: 1;
}
.${name} i {
  position: absolute; box-sizing: border-box;
  --p: calc(var(--i) / ${s.layers});
  --turn: calc(var(--p) * ${s.twist}deg);
  --ink: hsl(calc(${s.hue} + var(--p) * 135) 91% 70%);
  rotate: var(--turn);
  ${base.replaceAll(';',';\n  ').trim()}
  animation: ${name}-move ${s.period}s ${motion};
  animation-delay: calc(var(--p) * -${s.period * .72}s);
  animation-play-state: ${s.paused?'paused':'running'};
}
@keyframes ${name}-move {
  to { ${end} }
}
@media (prefers-reduced-motion: reduce) {
  .${name} i { animation: none; }
}`
}
export function artCode(s:ArtSettings) {
  const name = 'art-'+s.design
  const layers = Array.from({length:s.layers},(_,i)=>'    <i style="--i:'+i+'"></i>').join('\n')
  return `<style>\n${artStyle(s,name)}\n</style>
<div class="${name}" style="height:360px">
  <div>
${layers}
  </div>
</div>`
}
