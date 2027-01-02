// Real begonia glass, pressed in a shader: a relief lit from the side, bending the night behind it.
// It lies over the panes of the window in begonia.js and spreads from the finger that touched it.
import { lamps } from "./begonia";

const { floor, round } = Math;
const LAMPS = 20;
const SHADER = `
    precision highp float;
    uniform vec2 res;
    uniform float P,F,S,pane,rows,t,zt,back;
    uniform vec2 org,o,zp;
    uniform vec3 moon;
    uniform vec3 lamp[20];
    uniform vec2 lampc[20];
    float h1(vec2 p){
        p=fract(p*vec2(123.34,456.21));
        p+=dot(p,p+45.32);
        return fract(p.x*p.y);
    }
    float ns(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);
    }
    float fb(vec2 p){
        return ns(p)*.5+ns(p*2.1+7.)*.27+ns(p*4.3+3.)*.15+ns(p*8.7)*.08;
    }
    // profiles of the ridges and beads
    float bell(float x,float w){
        x/=w;
        return exp(-x*x);
    }
    float dome(float d,float r){
        return sqrt(max(0.,1.-d*d/(r*r)));
    }
    // a raised leaf from a to b along x, w wide
    float petal(vec2 q,float a,float b,float w){
        float m=(q.x-a)/(b-a);
        if(m<=0.||m>=1.)return 0.;
        float ww=w*pow(sin(3.14159*pow(m,1.35)),.8)+.0001;
        float d=dome(q.y,ww);
        return d*(.75+.25*smoothstep(.0,.35,abs(q.y)/ww))*min(1.,ww/w*1.3);
    }
    // the relief; g counts flowers
    float H(vec2 g){
        vec2 p=fract(g)-.5,a=abs(p);
        float e=min(length(a-vec2(.225,0.)),length(a-vec2(0.,.225)))-.255;
        float h=.034*bell(e+.018,.017)+.017*bell(e+.058,.010);
        float mx=max(a.x,a.y),mn=min(a.x,a.y);
        if(e<-.05){
            float pt=petal(vec2(mx,mn),.055,.335,.060);
            vec2 d=vec2(a.x+a.y,abs(a.x-a.y))*.7071;
            float sp=petal(d,.04,.185,.022);
            float cu=bell(length(d-vec2(.135,.034))-.021,.009)*step(.0,d.x);
            float ce=dome(length(p),.036);
            float orn=max(max(pt*.042,sp*.024),max(ce*.034,cu*.016));
            float near=smoothstep(.0,.010,orn);
            vec2 sz=vec2(.040,.0346),u=p/sz;
            float row=floor(u.y+.5);
            u.x+=mod(row,2.)*.5;
            vec2 f=vec2(fract(u.x+.5)-.5,u.y-row)*sz;
            float bd=dome(length(f),.0165)*.0125*smoothstep(-.07,-.085,e);
            h+=max(orn,bd*(1.-near));
        } else if(e>0.){
            vec2 q=.5-a;
            float r=length(q),th=atan(q.y,q.x);
            float k=cos(th*8.);
            float fl=bell(r-.072,.026)*smoothstep(-.5,.7,k)*.030;
            float st=max(0.,1.-abs(r-.128)/.034)*smoothstep(.9,-.9,k)*.030;
            float ce=dome(r,.024)*.024;
            float ro=max(max(fl,st),ce);
            h+=ro;
            h+=.0007*sin((g.y+.012*sin(g.x*9.))*6.2832*34.)*smoothstep(.15,.18,r)*smoothstep(.0,.02,e);
        }
        return h;
    }
    // what is behind the glass
    vec3 night(vec2 c){
        float d=length(c-moon.xy)/moon.z;
        float v=(c.y-o.y)/(rows*pane);
        vec3 l=mix(vec3(.055,.062,.078),vec3(.10,.095,.10),clamp(v,0.,1.));
        l+=vec3(1.,.97,.90)*(.46*smoothstep(1.2,.75,d)+.34*exp(-max(d-1.,0.)*1.5));
        for(int i=0; i<20; i++){
            float q=length(c-lamp[i].xy)/(lamp[i].z*1.5);
            l+=mix(vec3(.95,.90,.80),vec3(1.,.50,.38),lampc[i].x)*lampc[i].y*(.62*smoothstep(1.25,.5,q)+.15*exp(-q*1.1));
        }
        return l;
    }
    void main(){
        vec2 c=(org+vec2(gl_FragCoord.x,res.y-gl_FragCoord.y))/P;
        vec2 g=c-o-F;
        float sash=pane+2.*S;
        float right=step(sash+.5,g.x);
        g.x-=right*(sash+1.);
        float row=floor(g.y/(pane+S));
        vec2 l=vec2(g.x-S,g.y-row*(pane+S)-S);
        if(row<0.||row>=rows||l.x<0.||l.y<0.||l.x>pane||l.y>pane){
            gl_FragColor=vec4(0.);
            return;
        }
        float dist=length(c-zp);
        float n=fb(c*.085+3.)+.35*fb(c*.3);
        float span=length(vec2(2.*sash,rows*pane))*1.12;
        float tt=clamp((zt-.06)/1.5,0.,1.);
        tt=1.-pow(1.-tt,2.2);
        float front=tt<1.?tt*(span+40.)-22.:1e5;
        float d=dist+(n-.6)*9.;
        float m=smoothstep(front,front-16.,d);
        if(back>.5)m=1.-m;
        float glow=exp(-pow((d-front+5.)/7.,2.))*step(.001,tt)*(1.-tt)*.22;
        vec2 s=vec2(pane*.5);
        vec2 q=l/s;
        float E=.0035;
        vec2 nn=vec2(H(q+vec2(E,0.))-H(q-vec2(E,0.)),H(q+vec2(0.,E))-H(q-vec2(0.,E)))/(2.*E);
        vec2 wob=vec2(ns(c*.05)-.5,ns(c*.05+9.)-.5)*.10;
        vec3 N=normalize(vec3(-(nn*1.25+wob),1.));
        vec3 bg=night(c-N.xy*pane*.34)*.62+night(c-N.xy*pane*.16+1.5)*.38;
        float sway=.35*sin(t*.55);
        vec3 L1=normalize(vec3(.62+sway,-.62,.62)),L2=normalize(vec3(-.75,.35+sway,.5));
        float di=dot(N,L1)-L1.z;
        vec3 col=bg*(.95-.35*(1.-N.z));
        float amb=.30+.12*(1.-(c.y-o.y)/(rows*pane));
        col+=vec3(.86,.93,1.)*amb*(1.+1.35*di);
        vec3 V=vec3(0.,0.,1.);
        col+=vec3(.95,.98,1.)*.62*pow(max(dot(N,normalize(L1+V)),0.),46.)*smoothstep(.02,.2,length(nn));
        col+=vec3(.75,.85,1.)*.20*pow(max(dot(N,normalize(L2+V)),0.),22.)*smoothstep(.02,.2,length(nn));
        col*=1.-.30*smoothstep(.5,1.5,length(nn));
        float ed=min(min(l.x,l.y),min(pane-l.x,pane-l.y));
        col*=.45+.55*smoothstep(0.,4.5,ed);
        col=col/(1.+.22*col);
        col=max(col,0.);
        col=col*m+vec3(1.,.97,.93)*glow;
        float al=clamp(max(m,glow),0.,1.);
        gl_FragColor=vec4(min(col,vec3(al)),al);
    }
`;

/** Starts compiling the shader; on a phone that takes a while, so do it before the first touch. Returns null without WebGL. */
export function pressGlass(after) {
    const cv = document.createElement("canvas"),
        gl = cv.getContext("webgl", { alpha: true, antialias: false });
    if (!gl) return null;
    const pr = gl.createProgram();
    for (const [kind, src] of [
        [
            gl.VERTEX_SHADER,
            "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}",
        ],
        [gl.FRAGMENT_SHADER, SHADER],
    ]) {
        const o = gl.createShader(kind);
        gl.shaderSource(o, src);
        gl.compileShader(o);
        gl.attachShader(pr, o);
    }
    gl.linkProgram(pr);
    const aside = gl.getExtension("KHR_parallel_shader_compile"),
        at = {};
    let state = "compiling";
    // Asking for the result waits for it.
    function finish() {
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
            state = "broken";
            return;
        }
        state = "ready";
        gl.useProgram(pr);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 3, -1, -1, 3]),
            gl.STATIC_DRAW,
        );
        const a = gl.getAttribLocation(pr, "a");
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        for (let i = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i--; ) {
            const { name } = gl.getActiveUniform(pr, i);
            at[name.replace("[0]", "")] = gl.getUniformLocation(pr, name);
        }
    }
    cv.className = "glass";
    cv.hidden = true;
    cv.setAttribute("aria-hidden", "true");
    after.after(cv);
    return {
        canvas: cv,
        /** True once the shader is compiled. wait: do not come back without an answer. */
        ready(wait) {
            if (
                state === "compiling" &&
                (wait ||
                    !aside ||
                    gl.getProgramParameter(pr, aside.COMPLETION_STATUS_KHR))
            )
                finish();
            return state === "ready";
        },
        /**
         * win: the window, in cells of P px. x, y: where it was touched, in px.
         * age: seconds since then. back: the glass is on its way out.
         * unseen: only warm up, the first picture is the slowest.
         */
        draw(win, { P, dpr, t, x, y, age, back, unseen }) {
            const left = floor(win.x * P),
                top = floor(win.y * P),
                w = Math.ceil(win.w * P),
                h = Math.ceil(win.h * P),
                W = round(w * dpr),
                H = round(h * dpr);
            if (cv.width !== W || cv.height !== H) {
                cv.width = W;
                cv.height = H;
            }
            cv.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px`;
            cv.hidden = !!unseen;
            gl.viewport(0, 0, W, H);
            gl.uniform2f(at.res, W, H);
            gl.uniform2f(at.org, left * dpr, top * dpr);
            gl.uniform1f(at.P, P * dpr);
            gl.uniform1f(at.F, win.frame);
            gl.uniform1f(at.S, win.wood);
            gl.uniform1f(at.pane, win.pane);
            gl.uniform1f(at.rows, win.rows);
            gl.uniform1f(at.t, t);
            gl.uniform1f(at.zt, age);
            gl.uniform1f(at.back, back ? 1 : 0);
            gl.uniform2f(at.o, win.x, win.y);
            gl.uniform2f(at.zp, x / P, y / P);
            gl.uniform3f(at.moon, ...win.moon);
            const lights = lamps(win, t);
            while (lights.length < LAMPS) lights.push([-999, -999, 1, 0, 0]);
            gl.uniform3fv(
                at.lamp,
                lights.flatMap((l) => l.slice(0, 3)),
            );
            gl.uniform2fv(
                at.lampc,
                lights.flatMap((l) => l.slice(3)),
            );
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        hide() {
            cv.hidden = true;
        },
        drop() {
            cv.remove();
            gl.getExtension("WEBGL_lose_context")?.loseContext();
        },
    };
}
