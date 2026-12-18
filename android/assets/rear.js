'use strict';
// LYD 5 physical switch guide. These illustrative positions exist in memory
// only and never enter the device, room measurements or EQ library.
window.X8Rear=function(root){
  const controls=[
    ['Sensitivity',['+6 dB','0 dB','−6 dB'],['Higher input sensitivity','Reference sensitivity','Lower input sensitivity']],
    ['Standby mode',['On','Auto'],['Stays awake','Sleeps when idle']],
    ['Bass extension',['+10 Hz','0 Hz','−10 Hz'],['Less deep bass · More headroom','Standard bass extension','Deeper bass · Less headroom']],
    ['Sound balance',['Bright','Neutral','Dark'],['Less bass · More treble','No tilt','More bass · Less treble']],
    ['Position',['Wall','Free'],['Rear wall ≤ 50 cm','All walls > 50 cm']]
  ];
  const signs=[
    'M2 18V13M8 18V10M14 18V6M20 18V3M26 18V1',
    'M13 1v8M8 4a8 8 0 1 0 10 0',
    'M0 17C9 17 9 4 19 4H31M9 17C18 17 18 8 25 8H31',
    'M1 8 31 1M1 10H31M1 12 31 19',
    'M2 2V18H31M16 4H25V17H16ZM4 9H13M7 6 4 9 7 12M10 6 13 9 10 12'
  ];
  const slot=[1,1,1,1,1];
  let current=4;
  const data=root.querySelector('.rearInfo');
  const body=root.querySelector('.rearShell');
  body.innerHTML=controls.map(([key,values],i)=>
    '<button class="well well'+i+'" type="button" data-switch="'+i+'" aria-controls="rearInfo" aria-label="'+key+'">'+
      '<svg viewBox="0 0 32 20" aria-hidden="true"><path d="'+signs[i]+'"/></svg>'+
      '<span class="rail"><i></i></span><span class="levels" translate="no">'+
      values.map((v,j)=>'<span>'+(i===3?v[0]:v)+'</span>').join('')+'</span>'+
      '<b translate="no">'+['Sensitivity','Standby','Bass ext.','Balance','Position'][i]+'</b>'+
    '</button>').join('');
  const buttons=Array.from(body.querySelectorAll('button'));
  function paint(returnFocus){
    const [key,values,notes]=controls[current];
    buttons.forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(current===i));
      button.style.setProperty('--stop',slot[i]/(controls[i][1].length-1));
      Array.from(button.querySelector('.levels').children).forEach((span,j)=>span.classList.toggle('set',j===slot[i]));
    });
    data.innerHTML='<div class="row"><h3>'+key+'</h3><span class="guideTag">Illustration</span></div>'+
      '<div class="picks" role="group" aria-label="'+key+'">'+values.map((value,j)=>
        '<button aria-pressed="'+(j===slot[current])+'" data-detent="'+j+'">'+value+'</button>').join('')+
      '</div><p aria-live="polite">'+notes[slot[current]]+'</p>';
    if(returnFocus)data.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  }
  body.onclick=e=>{
    const target=e.target.closest('[data-switch]');
    if(!target)return;
    current=Number(target.dataset.switch);
    paint(false);
    data.scrollIntoView({block:'nearest'});
  };
  data.onclick=e=>{
    const target=e.target.closest('[data-detent]');
    if(!target)return;
    slot[current]=Number(target.dataset.detent);
    paint(true);
  };
  paint(false);
};
