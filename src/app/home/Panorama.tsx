import { useEffect, useRef } from 'react';
import type { WeatherKind } from '@/core/types';
import { FIRE, MOON, paintLayers } from './scenery';

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes, uM, uFire, uMoonAt; uniform float uT, uDay, uDusk, uMoon, uFog, uRain, uSnow, uAsh, uFlash;
uniform vec3 uGlow, uHor, uZen, uMist, uBg; uniform sampler2D uL0, uL1, uL2; out vec4 o;
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ s+=a*n(p); p=m*p; a*=.5; } return s; }
vec2 space(vec2 uv, float asp, float depth){ float s=max(1.,asp/2.); float c=mix(.665,.5,smoothstep(.75,1.6,asp)); return vec2(c+(uv.x-.5)*asp/(2.*s)*.95, uv.y/s*.97)+uM*depth*vec2(1.,-.35); }
void main(){
  vec2 uv = gl_FragCoord.xy/uRes; float asp = uRes.x/uRes.y; vec2 p = vec2((uv.x-.5)*asp, uv.y); float night = 1.-uDay;
  vec2 q0=space(uv,asp,.004), q1=space(uv,asp,.010), q2=space(uv,asp,.018), qs=space(uv,asp,.001);
  // sky
  vec3 col = mix(uHor, uZen, smoothstep(.28,.98,uv.y));
  col += uGlow*.34*exp(-pow((uv.y-.40)*3.6,2.))*(.55+uDusk);
  vec2 sp=p*85.; vec2 ic=floor(sp); float st=h(ic); vec2 so=fract(sp)-.5-(vec2(h(ic+3.1),h(ic+7.7))-.5)*.7;
  col += vec3(.9,.92,1.)*step(.92,st)*smoothstep(.13*st,.0,length(so))*(.45+.55*sin(uT*(.6+st*2.)+st*70.))*night*smoothstep(.35,.7,uv.y);
  float milky = fbm(p*vec2(1.7,3.1)+vec2(uv.y*2.,0.)); col += mix(uGlow,vec3(.45,.35,1.),.65)*pow(milky,3.2)*.55*night*smoothstep(.4,.95,uv.y);
  // moon
  vec2 md=(qs-uMoonAt)*vec2(2.,1.); float R=.098, r=length(md); vec2 mn=md/R; float k=cos(6.2832*uMoon), lim=sqrt(max(0.,1.-mn.y*mn.y));
  float lit = uMoon<.5 ? smoothstep(-.10,.12,mn.x-k*lim) : smoothstep(-.10,.12,-k*lim-mn.x);
  float crater=fbm(mn*2.6+11.)*.55+fbm(mn*6.+3.)*.25; float disc=smoothstep(R,R-.0035,r);
  vec3 moonCol=mix(vec3(1.,.93,.82),mix(uGlow,vec3(1.),.72),.4);
  float mv = mix(.25,1.,night);
  col = mix(col, moonCol*(.62+.62*(1.-crater))*(.045+lit), disc*mv*mix(.06+.94*lit,1.,night*.35));
  col += moonCol*(.26*exp(-r*7.)+.13*exp(-r*2.6))*mv*(.35+.65*sin(3.1416*uMoon));
  // clouds, lit from below by the great fire
  vec2 fd=(q2-uFire)*vec2(2.,1.); float fl=.84+.16*sin(uT*7.3)*sin(uT*3.1+1.)+.10*(n(vec2(uT*5.,1.))-.5);
  float c1=fbm(vec2(p.x*1.25+uT*.010,uv.y*3.3)+.9*fbm(vec2(p.x*2.1-uT*.006,uv.y*4.7+uT*.004)));
  float cl=smoothstep(.50-.16*uFog-.12*uRain,.98,c1)*smoothstep(.34,.66,uv.y);
  vec3 cloudCol=mix(uHor*.75,uZen*1.6+.03,.5)+moonCol*.42*exp(-r*3.4)*mv+uGlow*.95*exp(-length(fd)*4.4)*fl+uDay*.22;
  col=mix(col,cloudCol,cl*.86);
  // far range
  vec4 t=texture(uL0,q0); vec3 lay=mix(uHor*.62,uZen*1.25,.45)*(.55+t.r*1.25)+moonCol*t.b*.20*mv+uGlow*t.r*.07;
  lay=mix(lay,uMist,.34+.42*smoothstep(.62,.24,uv.y)); col=mix(col,lay,t.a);
  float f1=fbm(vec2(p.x*1.5-uT*.014,uv.y*6.+uT*.006)); col=mix(col,uMist*1.12,smoothstep(.40,.86,f1)*smoothstep(.64,.36,uv.y)*(.42+.5*uFog));
  // near range
  t=texture(uL1,q1); lay=mix(uZen*.9,uHor*.42,.35)*(.35+t.r*1.35)+moonCol*t.b*.17*mv+uGlow*t.r*.10*exp(-length(fd)*1.5);
  lay=mix(lay,uMist,.12+.34*smoothstep(.50,.16,uv.y)); col=mix(col,lay,t.a);
  float f2=fbm(vec2(p.x*1.1+uT*.020,uv.y*5.-uT*.008)+4.); col=mix(col,uMist*1.05,smoothstep(.42,.9,f2)*smoothstep(.52,.24,uv.y)*(.38+.55*uFog));
  // smoke and glow behind the citadel
  col += uGlow*fl*(.95*exp(-length(fd*vec2(1.,.8))*8.5)+.34*exp(-length(fd)*2.7));
  // citadel
  t=texture(uL2,q2); vec3 stone=mix(uZen*.55,vec3(.055,.042,.075),.6);
  lay=stone*(.35+t.r*2.1)+moonCol*t.b*.34*mv*(.4+.6*sin(3.1416*uMoon))+uGlow*(t.r*.9+t.b*.35)*fl*exp(-length(fd)*4.2)*.75+uDay*t.r*.22;
  float wf=.72+.28*sin(uT*(1.5+4.*h(floor(q2*340.)))+h(floor(q2*340.)+2.)*40.);
  lay=mix(lay,uMist,.03+.40*smoothstep(.36,.10,uv.y)+.30*uFog*smoothstep(.7,.3,uv.y));
  lay+=vec3(1.,.62,.24)*smoothstep(.45,.9,t.g)*wf*1.25*(1.-.55*uDay); col=mix(col,lay,t.a);
  // the hellfire itself
  vec2 fq=fd; float up=max(0.,fq.y); fq.x+=(fbm(vec2(fd.x*16.,fd.y*11.-uT*1.9))-.5)*.085*smoothstep(0.,.13,up)+(n(vec2(fd.y*9.-uT*2.4,3.))-.5)*.05*up*6.;
  float tall=.175+.03*sin(uT*2.1); float w=.031*pow(max(0.,1.-up/tall),.75)*smoothstep(-.012,.012,fq.y);
  float core=smoothstep(w,w*.15,abs(fq.x))*step(.0005,w); float heat=core*(1.-up/tall);
  col=mix(col,mix(uGlow*1.35,mix(vec3(1.,.93,.72),uGlow,.12)*1.3,smoothstep(.25,.85,heat)),clamp(core*1.2,0.,1.)*smoothstep(0.,.12,heat+.06));
  // low fog in front
  float f3=fbm(vec2(p.x*.9-uT*.026,uv.y*4.+uT*.010)+9.); col=mix(col,uMist*.9,smoothstep(.36,.92,f3)*smoothstep(.40,.06,uv.y)*(.5+.4*uFog));
  // embers rise, or ash falls
  for(int i=0;i<3;i++){ float fi=float(i), kk=6.5+fi*5.; vec2 e=p*kk; e.y-=uT*(.34+.17*fi)*mix(1.,-.6,uAsh); e.x+=sin(e.y*.7+uT*.35+fi*2.)*.4; vec2 id=floor(e); float hh=h(id+fi*17.3); vec2 f=fract(e)-.5-(vec2(h(id+1.7),h(id+9.2))-.5)*.72; col+=uGlow*step(.80-.12*uAsh,hh)*smoothstep(.052,.0,length(f))*(.35+.65*sin(uT*2.6+hh*50.))*1.7*smoothstep(1.02,.35,uv.y); }
  // weather
  if(uRain>.01){ for(int i=0;i<2;i++){ float kk=1.+float(i)*.8; vec2 q=p*vec2(46.,5.2)*kk; q.x+=q.y*.55; q.y+=uT*8.5*(1.+.3*float(i)); vec2 id=floor(q), f=fract(q)-.5; col+=vec3(.55,.6,.75)*step(.80,h(id))*smoothstep(.055,.0,abs(f.x))*smoothstep(.5,.05,abs(f.y))*.17*uRain; } }
  if(uSnow>.01){ for(int i=0;i<4;i++){ float fi=float(i), kk=7.+fi*6.; vec2 q=p*kk; q.y+=uT*(.55+.25*fi); q.x+=sin(uT*.4+q.y*.6+fi)*.5; vec2 id=floor(q), f=fract(q)-.5-(vec2(h(id+fi),h(id+5.+fi))-.5)*.7; col+=vec3(.85,.9,1.)*step(.42,h(id+fi*3.))*smoothstep(.085,.02,length(f))*.62*uSnow; } }
  col+=vec3(.62,.66,1.)*uFlash*(.35+.65*cl)*smoothstep(.2,.8,uv.y);
  // reading shade on the left, fade into the page
  col*=1.-.50*smoothstep(.62,.0,uv.x)*smoothstep(1.7,2.0,asp+.6)*(.72+.5*uDay);
  col=mix(uBg,col,smoothstep(.0,.30,uv.y)); col*=.80+.20*smoothstep(1.25,.35,length((uv-vec2(.55,.55))*vec2(1.15,1.)));
  col=col/(1.+.16*max(max(col.r,col.g),col.b)); col+=(h(gl_FragCoord.xy+fract(uT))-.5)/160.;
  o=vec4(col,1.);
}`;

type V3 = [number, number, number];
const hex = (s: string): V3 => [1, 3, 5].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255) ** 1.55) as V3;
const mix = (a: V3, b: V3, k: number): V3 => a.map((v, i) => v + (b[i] - v) * k) as V3;
/** colours per scenery: fire, night horizon, night zenith, dusk horizon, day horizon, day zenith, mist */
const SCENERY: Record<string, string[]> = {
  glut: ['#ff7a2a', '#5a2440', '#150d2c', '#d9602c', '#d8a071', '#4c5a86', '#4a2c48'],
  frost: ['#6fd0ff', '#24507a', '#0a1230', '#7a7fc0', '#b9d3e6', '#5b84b4', '#3b5878'],
  wald: ['#8fe36a', '#1f4a40', '#0a1a22', '#a8843c', '#c2d1a4', '#4f7f86', '#2c4c44'],
  wueste: ['#ffb04a', '#6a3428', '#1a1030', '#e6883c', '#ecc893', '#6b86ae', '#6a4238'],
  meer: ['#63f0d0', '#1f4c6a', '#08142c', '#c9705c', '#b7d6d6', '#3f79a6', '#2c4f66'],
  schatten: ['#b06bff', '#3c2466', '#0d0822', '#8a3f86', '#a99ac2', '#4b4a7c', '#382a58'],
};
export interface PanoramaProps { daylight: number; moon: number; weather: WeatherKind; scenery: string; still?: boolean; quality?: string }

export function Panorama(props: PanoramaProps) {
  const ref = useRef<HTMLCanvasElement>(null), live = useRef(props);
  live.current = props;
  useEffect(() => {
    const cv = ref.current!;
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) { cv.classList.add('ohne-gl'); return; }
    const make = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (name: string) => gl.getUniformLocation(prog, name);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    paintLayers().forEach((img, i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(u(`uL${i}`), i);
    });
    gl.uniform2f(u('uFire'), ...FIRE); gl.uniform2f(u('uMoonAt'), ...MOON);
    const U = Object.fromEntries(['uRes', 'uM', 'uT', 'uDay', 'uDusk', 'uMoon', 'uFog', 'uRain', 'uSnow', 'uAsh', 'uFlash', 'uGlow', 'uHor', 'uZen', 'uMist', 'uBg'].map((n) => [n, u(n)]));
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let scale = 0.72, raf = 0, visible = true, last = 0, slow = 0, mx = 0, my = 0, tx = 0, ty = 0, flash = 0, first = true;
    const t0 = performance.now() - 40_000;
    const resize = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5) * scale; const w = Math.max(2, Math.round(r.width * d)), hh = Math.max(2, Math.round(r.height * d)); if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; gl.viewport(0, 0, w, hh); } };
    const draw = (now: number) => {
      const s = live.current, still = calm.matches || s.still;
      const min = s.quality === 'niedrig' ? 90 : s.quality === 'mittel' ? 48 : 30;
      if (visible && (first || now - last >= min)) {
        // a weak device gets a coarser picture instead of a slow page
        if (!first && now - last > 70 && now - last < 1000 && ++slow > 12 && scale > 0.3) { scale *= 0.8; slow = 0; }
        last = now; resize();
        const [glow, horN, zenN, horD, horT, zenT, mist] = (SCENERY[s.scenery] ?? SCENERY.glut).map(hex);
        const day = s.daylight, dusk = Math.max(0, 1 - Math.abs(day - 0.42) / 0.42);
        const grey = { regen: 0.35, gewitter: 0.5, nebel: 0.4, schnee: 0.3, sturm: 0.45, asche: 0.3, wolkig: 0.2, klar: 0 }[s.weather] ?? 0;
        const hor = mix(mix(mix(horN, horT, day), horD, dusk * 0.85), mist, grey), zen = mix(mix(zenN, zenT, day * 0.8), mist, grey * 0.5);
        mx += (tx - mx) * 0.06; my += (ty - my) * 0.06;
        if (s.weather === 'gewitter' && !still && Math.random() < 0.006) flash = 1;
        flash *= 0.82;
        const t = still ? 47 : (now - t0) / 1000;
        gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform2f(U.uM, still ? 0 : mx, still ? 0 : my); gl.uniform1f(U.uT, t);
        gl.uniform1f(U.uDay, day); gl.uniform1f(U.uDusk, dusk); gl.uniform1f(U.uMoon, Math.min(0.9, Math.max(0.1, s.moon)));
        gl.uniform1f(U.uFog, s.weather === 'nebel' ? 1 : s.weather === 'regen' || s.weather === 'schnee' ? 0.45 : 0.12);
        gl.uniform1f(U.uRain, s.weather === 'regen' ? 0.8 : s.weather === 'gewitter' ? 1.2 : 0); gl.uniform1f(U.uSnow, s.weather === 'schnee' ? 1 : 0);
        gl.uniform1f(U.uAsh, s.weather === 'asche' ? 1 : 0); gl.uniform1f(U.uFlash, flash > 0.03 ? flash * (Math.random() > 0.35 ? 1 : 0.2) : 0);
        gl.uniform3f(U.uGlow, ...glow); gl.uniform3f(U.uHor, ...hor); gl.uniform3f(U.uZen, ...zen); gl.uniform3f(U.uMist, ...mix(mist, horT, day * 0.5));
        gl.uniform3f(U.uBg, 11 / 255, 8 / 255, 19 / 255);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (first) { first = false; cv.classList.add('da'); }
        if (still) { raf = 0; setTimeout(() => { if (!raf) raf = requestAnimationFrame(draw); }, 1500); return; }
      }
      raf = requestAnimationFrame(draw);
    };
    const move = (e: PointerEvent) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(cv); addEventListener('pointermove', move, { passive: true });
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); raf = -1; io.disconnect(); removeEventListener('pointermove', move); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
  }, []);
  return <canvas ref={ref} className="panorama" aria-hidden />;
}
