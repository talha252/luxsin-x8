'use strict';
/* No monitor, native bridge or saved bank. Only the graph and editor are shared. */
window.X8Tutorial = function ({icon}) {
  const sheet = document.createElement('dialog');
  sheet.id = 'eqTutorial';
  sheet.setAttribute('translate', 'no');
  sheet.setAttribute('aria-labelledby', 'tutTitle');
  document.body.append(sheet);
  const find = selector => sheet.querySelector(selector);
  const t = (en, tr) => sheet.lang === 'tr' ? tr : en;
  const db = n => (n > 0 ? '+' : '') + String(n).replace('.', t('.', ',')) + ' dB';
  const sample = {name:'Studio', autoPre:0, canDel:0, preamp:-4.5, filters:[
    {type:4, fc:340, gain:-1.5, q:1.4}, {type:5, fc:90, gain:2.5, q:0.7},
    {type:4, fc:2100, gain:1.8, q:1.1}, {type:6, fc:8400, gain:-1.5, q:0.7}
  ]};
  const example = () => ({...sample, filters:sample.filters.map((f,i) => i ? {...f} : {...f, gain:-4})});
  const rate = 96000;
  let step, dispose, draft, trimmed, opener;
  const line = (glyph, title, description) =>
    '<div class="tutRow">' + icon(glyph) + '<div><strong>' + title + '</strong><p>' + description + '</p></div></div>';
  // Identical dB range and frequency mapping on both sides of the comparison.
  function graph(edited, side) {
    const path = preset => 'M' + X8EQ.response({...preset, preamp:0}, rate).points.map(([hz, gain]) =>
      (17 + 102 * Math.log10(hz/20)).toFixed(2) + ' ' + (78 - Math.min(15, Math.max(-15, gain))*4.5).toFixed(2)).join('L');
    const a = path(sample), b = path(edited);
    return '<svg viewBox="0 0 340 170" role="img" aria-label="' +
      t('Original and edited filters before preamp','Ön kazanç hariç orijinal ve düzenlenmiş filtreler') + '">' +
      '<g stroke="#303e42"><path d="M17 33H323M17 123H323M88 10V145M190 10V145M292 10V145"/>' +
      '<path d="M17 78H323" stroke="#536467"/></g><g fill="#a8b8bc" font-size="11" text-anchor="middle">' +
      '<text x="88" y="160">100 Hz</text><text x="190" y="160">1 kHz</text><text x="292" y="160">10 kHz</text>' +
      '<text x="16" y="28">+10</text><text x="16" y="118">−10</text></g>' +
      '<path fill="none" stroke="#94a9b0" stroke-dasharray="4 4" stroke-width="2" d="' + (side==='a'?b:a) + '"/>' +
      '<path fill="none" stroke="' + (side==='a'?'#8be3c6':'#f4c17a') + '" stroke-width="3" d="' + (side==='a'?a:b) + '"/></svg>';
  }
  function intro(host) {
    host.innerHTML =
      '<div class="tutGraph"><div><span>Studio</span><b>' + t('Lower mids','Alt orta sesler') + ' · 340 Hz</b></div>' +
      graph(example(),'b') + '</div>' +
      line('wifi', t('Connect when you’re ready','Hazır olunca bağlan'),
        t('Use Find X8 on the same Wi-Fi or enter the IP under About → Mobile Control. You can practice without connecting.',
          'Aynı Wi-Fi ağında X8’i bul ya da About → Mobile Control altındaki IP adresini gir. Alıştırma için bağlantı gerekmez.')) +
      line('dial', t('Start in Overview','Genel bakıştan başla'),
        t('Check LYD 5 on XLR or T5 on headphones. The dial changes volume. Tap the curve to edit a copy of the selected preset.',
          'XLR’de LYD 5, kulaklıkta T5 göründüğünü kontrol et. Kadran sesi ayarlar. Seçili profilin kopyasını düzenlemek için eğriye dokun.')) +
      line('editCurve', t('Try a small cut','Biraz azaltmayı dene'),
        t('In this example, a voice sounds boxy. Lower one band, check headroom and compare the two curves. Practice is silent.',
          'Bu örnekte konuşma sesi kutudan gelir gibi. Bir bandı kıs, ön kazancı kontrol et ve eğrileri karşılaştır. Alıştırma sessizdir.'));
  }
  function practice(host, fit) {
    const preset = fit ? {...draft, preamp:0} : sample;
    host.innerHTML = '<div id="tutEditor"></div><p id="tutHint" role="status"></p>' +
      '<button id="tutExample">' + (fit ? t('Reset this step','Bu adımı sıfırla') : t('Show me the edit','Örnek düzenlemeyi göster')) + '</button>';
    function mount(source) {
      dispose?.();
      dispose = X8CurveEditor(find('#tutEditor'), {preset:source, original:sample, rate,
        onChange(p, dirty, moving) {
          const cut = p && p.filters[0].gain <= -2.5;
          const ok = !!(cut && !moving);
          find('#tutNext').disabled = !ok;
          if (ok) {
            if (fit) trimmed = p;
            else draft = p;
          }
          if (moving) return;
          find('#tutHint').classList.toggle('ready', ok);
          find('#tutHint').textContent = ok ?
            (fit ? t('Headroom check passed. Preamp ', 'Ön kazanç uygun · ') + db(p.preamp) :
              t('Band 1 is now at ', '1. bant artık ') + db(p.filters[0].gain) + t('. Try Undo, then More and Redo.', '. Geri al, ardından Ayarlar ve Yinele’yi dene.')) :
            !p ? t('Follow the warning above. Lower the boosts if the trim limit is reached.',
              'Yukarıdaki uyarıyı izle. Ön kazanç sınırına ulaştıysan yükselttiğin bantları kıs.') :
              t('Select band 1. A higher Q makes a narrower peak. Keep gain at −2.5 dB or lower.',
                '1. bandı seç. Yüksek Q tepeyi daraltır. Kazanç −2,5 dB veya daha düşük olmalı.');
        }});
    }
    find('#tutExample').onclick = () => mount(fit ? preset : example());
    mount(preset);
  }
  function compare(host) {
    host.innerHTML = '<div class="tutGraph" id="tutGraph"></div><div class="tutPair">' +
      '<button id="tutA">A · ' + t('Original','Orijinal') + '</button><button id="tutB">B · ' + t('Edited','Düzenlenen') + '</button></div>' +
      '<p id="tutHint" role="status"></p>' +
      line('waves', t('Live starts off','Canlı başlangıçta kapalı'),
        t('On the X8, enable PEQ separately if needed. With Live on, lift your finger to preview a valid drag. After typing, tap Edited.',
          'X8’de gerekirse PEQ’yu ayrıca aç. Canlı açıkken geçerli bir değişikliği dinlemek için noktayı bırak. Sayı girince Düzenlenen’e dokun.')) +
      line('refresh', t('Restore with A','A ile geri dön'),
        t('B is temporary. Tap Original to restore the saved curve. The X8 reports the saved selection, so check the sound by ear.',
          'B geçicidir. Kayıtlı eğriye dönmek için Orijinal’e dokun. X8 kayıtlı seçimi bildirir. Sesi dinleyerek kontrol et.'));
    function choose(b) {
      const preset = b ? trimmed : sample;
      find('#tutA').setAttribute('aria-pressed', String(!b));
      find('#tutB').setAttribute('aria-pressed', String(b));
      find('#tutGraph').innerHTML = '<div><span>' + (b?'B':'A') + ' · ' + preset.filters[0].fc + ' Hz</span><b>' +
        db(preset.filters[0].gain) + '</b></div>' + graph(trimmed, b?'b':'a');
      if (b) find('#tutNext').disabled = false;
      find('#tutHint').textContent = t('Solid line shows ', 'Düz çizgi ') + (b?'B':'A') +
        t(' before preamp. Preamp ', ' eğrisini gösterir. Grafiğe dahil olmayan ön kazanç ') + db(preset.preamp);
    }
    find('#tutNext').disabled = true;
    find('#tutA').onclick = () => choose(false);
    find('#tutB').onclick = () => choose(true);
    choose(false);
  }
  function review(host) {
    const label = t('Studio · Edit','Studio · Düzenleme');
    const status = t('Practice only','Sadece alıştırma');
    host.innerHTML = '<div class="tutGraph"><div><span>Studio → ' + label + '</span></div>' +
      graph(trimmed,'b') + '</div><div id="tutResult" role="status"></div><button id="tutApply"></button>' +
      line('layers', t('Keep every original','Orijinalleri koru'),
        t('Apply on X8 restores a preview before review. Select on X8 reuses a match. Create & apply adds a new preset, selects it and checks the result. Enable PEQ separately.',
          'X8’e uygula, onaydan önce önizlemeyi geri alır. Eşleşme varsa X8’de seç ile kullan. Oluştur ve uygula yeni profil ekler, seçer ve doğrular. PEQ’yu ayrıca aç.')) +
      line('refresh', t('If the connection drops','Bağlantı kesilirse'),
        t('Reconnect and refresh the bank. Check the output, selected preset and PEQ before retrying. A new row may already exist.',
          'Yeniden bağlanıp listeyi yenile. Tekrar denemeden önce çıkışı, seçili profili ve PEQ’yu kontrol et. Yeni kayıt zaten eklenmiş olabilir.'));
    const button = find('#tutApply');
    let created = false;
    function show(selected) {
      find('#tutResult').textContent = t('Simulated selection · ', 'Örnek seçim · ') + (selected ? label : 'Studio') +
        (created ? t(' · 2 presets',' · 2 profil') : t(' · 1 preset',' · 1 profil'));
      button.textContent = status + ' · ' + (selected ? t('Return to original','Orijinale dön') :
        created ? t('Select on X8','X8’de seç') : t('Create & apply','Oluştur ve uygula'));
      button.onclick = () => {
        created = true;
        find('#tutNext').disabled = false;
        show(!selected);
      };
    }
    find('#tutNext').disabled = true;
    show(false);
  }
  function render(n) {
    dispose?.();
    dispose = null;
    step = n;
    const pages = [
      [t('Get to know your X8','X8’i tanı'), t('Follow a voice EQ example in five steps. Nothing here sends audio or changes the X8.',
        'Beş adımda konuşma sesi için EQ dene. Burada ses çalınmaz ve X8 ayarları değişmez.')],
      [t('Shape a voice','Konuşma sesini düzenle'),t('Select band 1 and swipe down on the graph to reach −4 dB. Swipe sideways for frequency. Each swipe locks to one direction.',
        '1. bandı seçip grafikte aşağı kaydırarak −4 dB’ye in. Frekans için yana kaydır. Her hareket tek yöne kilitlenir.')],
      [t('Leave headroom','Ön kazancı ayarla'),t('We set preamp to 0 for this exercise. Boosts add up. Tap “Set to” under the graph to lower the overall level.',
        'Bu adım için ön kazancı 0 yaptık. Kazanç artışları toplanır. Genel seviyeyi düşürmek için grafiğin altındaki Ayarla’ya dokun.')],
      [t('Compare A and B','A ve B’yi karşılaştır'), t('Tap B, then switch back to A. Look at the dip around band 1. Only the graph changes here.',
        'B’ye dokun, sonra A’ya dön. 1. banttaki çukura bak. Burada yalnızca grafik değişir.')],
      [t('Review before saving','Kaydetmeden önce kontrol et'), t('Practice creating a copy. Return to the original, then select the copy again to reuse it.',
        'Bir kopya oluştur. Orijinale dön ve aynı kopyayı tekrar seçerek kullan.')]
    ];
    sheet.innerHTML = '<header><span>' + icon('learn') + t('EQ tutorial','EQ rehberi') + '</span>' +
      '<button id="tutDone">' + t('Close','Kapat') + '</button></header>' +
      '<section class="tutBody"><div class="tutStep"><strong>' + (n+1) + ' / ' + pages.length +
      '</strong><progress max="' + pages.length + '" value="' + (n+1) + '" aria-label="' + t('Progress','İlerleme') + '"></progress>' +
      '<span>' + t('Offline practice','Çevrimdışı alıştırma') + '</span></div>' +
      '<h2 id="tutTitle" tabindex="-1">' + pages[n][0] + '</h2><p class="tutGoal">' + pages[n][1] + '</p><div id="tutStage"></div></section>' +
      '<footer><button id="tutPrev">' + t('Back','Geri') + '</button><button id="tutNext">' +
      (n === pages.length-1 ? t('Finish','Bitir') : n===0 ? t('Try the editor','Düzenlemeyi dene') : t('Next','İleri')) + icon('next') + '</button></footer>';
    find('#tutPrev').hidden = !n;
    find('#tutPrev').onclick = () => render(n-1);
    find('#tutDone').onclick = close;
    find('#tutNext').onclick = () => n === pages.length-1 ? close() : render(n+1);
    const stage = find('#tutStage');
    if (step===0) intro(stage);
    if (step===1 || step===2) practice(stage, step===2);
    if (step===3) compare(stage);
    if (step===4) review(stage);
    if (sheet.open) find('#tutTitle').focus({preventScroll:true});
  }
  function close() {
    if (!sheet.open) return false;
    if (dispose?.closeOptions?.()) return true;
    dispose?.();
    dispose = draft = trimmed = null;
    sheet.close();
    sheet.replaceChildren();
    if (opener?.isConnected) opener.focus({preventScroll:true});
    opener = null;
    return true;
  }
  function open(event) {
    if (sheet.open) return;
    opener = event?.currentTarget || document.activeElement;
    sheet.lang = window.X8Locale.get();
    render(0);
    sheet.showModal();
    find('#tutTitle').focus({preventScroll:true});
  }
  sheet.oncancel = e => { e.preventDefault(); close(); };
  for (const button of document.querySelectorAll('[data-tutorial]')) button.onclick = open;
  return {open, back:close};
};
