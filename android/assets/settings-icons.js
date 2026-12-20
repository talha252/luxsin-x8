'use strict';
// Icons carry no text. Keep the translated name and the current value on the control.
(function(w){
  const symbols={
    mic:'voice',sliders:'mix',volume:'speaker',bell:'bell',network:'wifi',speaker:'spk',headphones:'hp',
    monitor:'activity',audio:'signal',device:'chip',library:'learn',settings:'mix',advanced:'chip',
    visualizer:'waves',bluetooth:'bluetooth',plus:'plus',minus:'minus',refresh:'refresh',next:'next',
    update:'download',download:'download',usb:'usb',coax:'coax',dial:'dial',layers:'layers',
    tone:'mix',loudness:'speaker',effect:'spark',song:'song',dsp:'chip',scene:'layers',signal:'signal'
  };
  const paths={
    rack:'M3 4h18v6H3zM3 14h18v6H3zM6 7h.1M6 17h.1M12 7h5M12 17h5',
    display:'M5 4h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM12 17v3m-4 0h8',
    input:'M3 12h12m-5-5 5 5-5 5M13 4h6q2 0 2 2v12q0 2-2 2h-6',
    output:'M9 12h12m-5-5 5 5-5 5M11 4H5Q3 4 3 6v12q0 2 2 2h6',
    about:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 7h.01M11 11h1v6',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14M12 17h.01',
    language:'M2 5h12M8 3v2M5 8q1 4 6 7M12 5Q10 13 3 16M13 21l4.5-12L22 21m-7.5-4h6',
    meter:'M4 19a10 10 0 1 1 16 0H4Zm8-4 5-7M6 12h1m5-7v1m6 6h-1',
    home:'M2 11 12 3l10 8M5 9v12h5v-6h4v6h5V9',
    system:'M2 6h5m4 0h11M2 12h12m4 0h4M2 18h5m4 0h11M7 4h4v4H7zM14 10h4v4h-4zM7 16h4v4H7z',
    power:'M12 2v10M6 5a9 9 0 1 0 12 0',
    check:'M4 12l5 5L20 6',close:'M5 5l14 14M5 19 19 5',undo:'M9 5 3 11l6 6m-6-6h11q7 0 7 8',
    external:'M14 3h7v7M21 3 10 14M10 5H5Q3 5 3 7v12q0 2 2 2h12q2 0 2-2v-5',
    identity:'M12 2 3 6v5q0 6 9 11 9-5 9-11V6ZM8 12l3 3 5-6',
    counter:'M9 3 5 21M19 3l-4 18M4 9h17M3 15h17',
    light:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5m11-11L19 5',
    pulse:'M2 12h3l3-7 5 14 3-10 2 3h4',
    ring:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM7 12a5 5 0 0 1 10 0M12 16v1',
    sleep:'M21 14A9 9 0 0 1 10 3a9.3 9.3 0 1 0 11 11Z',
    timer:'M12 2v3m-3-3h6m3 5 2-2M20 13a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 9v4l3 2',
    led:'M3 16h18v4H3ZM12 3v8M5 5l3 6m11-6-3 6',
    channel:'M12 2q7 8 7 13a7 7 0 0 1-14 0Q5 10 12 2ZM9 15q0 3 3 3',
    peq:'M2 17h3c4 0 3-11 7-11s3 11 7 11h3M3 21h18',
    width:'M2 12h7m-3-4-4 4 4 4m16-4h-7m3-4 4 4-4 4M12 4v16',
    crossfeed:'M2 6h3c6 0 7 12 13 12h4m-4-4 4 4-4 4M2 18h3q3 0 5-4M14 10q2-4 5-4h3m-4-4 4 4-4 4',
    balance:'M3 12h18M12 4v16M5 8l-3 4 3 4M19 8l3 4-3 4',
    bass:'M2 6h5c5 0 5 12 10 12h5M2 21h20',
    mid:'M2 18h3c3 0 3-12 7-12s4 12 7 12h3M2 21h20',
    treble:'M2 18h5c5 0 5-12 10-12h5M2 21h20',
    threshold:'M2 17h20M5 13V8m7 5V3m7 10v-3',
    filter:'M2 6h8c6 0 6 13 12 13M2 19h12',
    steps:'M2 19h7v-5h6V9h6V4',
    gain:'M3 15V9m6 9V6m6 15V3m4 9h4m-2-2v4',
    impedance:'M3 12h3l2-4 3 8 3-8 3 8 2-4h2',
    polarity:'M3 8h18l-4-4M21 16H3l4 4',
    i2s:'M2 7h20l-3 10H5zM7 11h.1M12 11h.1M17 11h.1M10 14h.1M14 14h.1',
    optical:'M8 4h8l4 4v12H4V8ZM9 13h6m-3-3v6',
    mute:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6M16 15l6-6',
    press:'M7 11V8a5 5 0 0 1 10 0v2M5 15l5 6h8l2-8-6-2V8a2 2 0 0 0-4 0v8l-3-3q-2-1-2 2Z',
    play:'M6 3v18l14-9Z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',
    prev:'M5 5v14M19 5v14L8 12Z',skip:'M19 5v14M5 5v14l11-7Z',
    hearing:'M4 11a8 8 0 1 1 14 5q-2 2-3 4a4 4 0 0 1-7 0M8 11a4 4 0 0 1 8 0q0 3-3 4',
    guard:'M4 6h16M8 13l4-4 4 4m-4-4v12',
    file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h6'
  };
  function svg(name){
    const symbol=Object.prototype.hasOwnProperty.call(symbols,name)?symbols[name]:null;
    const line=Object.prototype.hasOwnProperty.call(paths,name)?paths[name]:paths.help;
    return '<svg class="i si" aria-hidden="true" focusable="false" viewBox="0 0 24 24">'+
      (symbol?'<use href="#'+symbol+'"/>':'<path d="'+line+'"/>')+'</svg>';
  }
  function button(name,label){
    const text=String(label).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    return svg(name)+'<span>'+text+'</span>';
  }
  w.X8Icons=Object.freeze({svg,button});
})(window);
