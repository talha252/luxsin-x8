"""Build an offline UI preview from the exact packaged controls. No Android bridge."""
from pathlib import Path
from hashlib import sha256
import base64

BASE = Path(__file__).resolve().parents[1]
ASSETS = BASE/'android/assets'


def combine(names):
    return '\n'.join((ASSETS/name).read_text(encoding='utf-8') for name in names)


def build():
    index = (ASSETS/'index.html').read_text()
    icons = index.split('<body>')[1].split('<main>')[0]
    css = combine(['app.css','soundware.css','dock.css','visualizer.css']) + """
    #preview{max-width:560px;height:100dvh;min-height:420px;display:flex;flex-direction:column;gap:12px;
        padding:10px 16px 24px;justify-content:center;align-items:stretch}
    #preview #dashboard{grid-template-rows:auto;display:block}
    #preview .instrument{--dial:clamp(132px,45vh,280px);min-height:0;padding:20px 4px}
    #preview .presetCard{display:none}
    #preview .signalPanel{min-height:0}
    #preview .ports{padding-top:16px}
    #preview #openVis{background:#382c1c;border:1px solid #694a28;border-radius:16px;
        min-height:50px;gap:9px;font-size:15px}
    #visDial{background:var(--gold);color:#211a0f}
    #preview>small{text-align:center;letter-spacing:.6px;color:var(--muted)}
    #preview header{height:36px}
    @media(orientation:landscape) and (max-height:500px){
     #preview{min-height:300px;display:grid;grid-template-columns:3fr 2fr;max-width:800px;
         grid-template-rows:1fr auto 1fr;align-items:center}
     #preview #dashboard{grid-column:1;grid-row:1/4}
     #preview .instrument{--dial:clamp(110px,40vh,220px);padding:6px}
     #preview header{align-self:end}
     #preview>small{align-self:start}
    }
    """
    js = combine(['eq.js','profiles.js','overview.js','dial.js','meters.js','visualizer.js']) + """
    ;(()=>{
       const $=id=>document.getElementById(id);
       const icon=id=>'<svg class="i" aria-hidden="true"><use href="#'+id+'"/></svg>';
       const data={demo:true,live:true,state:{input:1,output:0,volume:75,peqEnable:1,
          peqSelect:0,audio_enable:1,dsp_enable:1,audioFormat:'PCM 48 kHz'},events:[]};
       const ui={view:()=>data,demoStep:d=>{
         data.state.volume=Math.max(0,Math.min(200,data.state.volume+d));
         overview.render(data);dial.sync();
       }};
       window.X8Locale={get:()=>'en'};
       const overview=X8Overview({$,esc:String,icon,age:String,format:()=>({hz:48000,direct:false}),
          names:['USB','USB-C'],routes:['XLR'],yes:()=> 'On',actions:{}});
       const dial=X8Dial({$,ui,icon});
       const visual=X8Visualizer({$,ui,icon,dial});
       overview.render(data);dial.sync();
       function open(){
         visual.open();
         const go=document.createElement('button');
         go.id='visDial';
         go.innerHTML=icon('dial')+'Try knob';
         go.onclick=visual.close;
         $('visOther').after(go);
       }
       $('openVis').onclick=open;
       window.addEventListener('keydown',e=>{if(e.key==='Escape')visual.back();});
       open();$('visClose').blur();
    })();
    """
    assert '</script' not in js.lower()
    digest = base64.b64encode(sha256(js.encode()).digest()).decode()
    html = f'''<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-{digest}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
    <title>X8 Monitor · Visualizer demo</title><style>{css}</style></head>
    <body data-screen="dashboard">{icons}
    <main id="preview"><header><div class="logo">X8 <span>Monitor</span></div><small>DEMO</small></header>
    <div id="dashboard"></div>
    <button id="openVis"><svg class="i"><use href="#waves"/></svg>Visualizer</button>
    <small>Simulated volume · No X8 connection</small></main>
    <div hidden id="tabs"></div><div hidden id="tools"></div><div hidden id="shade"></div>
    <div hidden id="levelTool"></div><div hidden id="listeningHub"></div>
    <section id="visualizer" role="dialog" aria-modal="true" aria-labelledby="visTitle" hidden></section>
    <script>{js}</script></body></html>'''
    out = BASE/'build/X8-Visualizer-v0.16.0.html'
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, encoding='utf-8')


if __name__ == '__main__':
    build()
