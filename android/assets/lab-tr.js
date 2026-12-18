// Applied once to the offline lab's controls. Reloading restores English.
(()=>{
  'use strict';
  const root=document.documentElement, main=document.querySelector('main');
  if(!main||root.lang==='tr'||!main.querySelector('#runStartup'))return;
  const tr={
    'Firmware Lab':'Yazılım labı','Offline':'Çevrimdışı','Back to bench':'Teste dön',
    'Simulation only':'Yalnızca simülasyon','Loading':'Yükleniyor','Loading the offline controller…':'Denetleyici yükleniyor…',
    'Display inactive':'Ekran kapalı','RAM only':'Yalnız RAM','Audio blocked':'Ses engelli',
    'Display rescue':'Ekran kurtarma','Checking display':'Ekran sınanıyor','Three checks passed':'Üç test geçti',
    'Image rejected':'İmaj reddedildi','Inhibit proof lost':'Çıkış engeli doğrulanamadı',
    'Watchdog expired':'Gözetim süresi doldu','RAM discarded':'RAM temizlendi',
    'Check a separate simulated image. The display runs without changing the saved profiles or failed builds.':'Ayrı bir yazılım imajını simülasyonda sınayın. Ekran testi kayıtlı profilleri ve başarısız sürümleri değiştirmez.',
    'Try build A':'A’yı dene','Lose inhibit':'Engeli kaldır','Miss heartbeat':'Yaşam sinyalini atla',
    'Cut RAM power':'RAM gücünü kes','Level':'Seviye','Reduce level':'Seviyeyi düşür','Raise level':'Seviyeyi artır',
    'Input':'Giriş','Format':'Biçim','Coaxial':'Koaksiyel','Optical':'Optik','Native DSD':'Doğal DSD',
    'Output profile':'Çıkış profili','4.4 mm balanced':'4,4 mm dengeli','XLR4 headphones':'XLR4 kulaklık','RCA line':'RCA hat',
    'Profile ceiling':'Profil üst sınırı','Restart':'Yeniden başlat','Mute':'Sessize al','Continue':'Devam',
    'Power cut':'Kesinti','Startup':'Açılış','Signal':'Sinyal','Scenarios':'Senaryolar','Interrupt a save':'Kaydı yarıda kes',
    'Change the level or route above, then cut power. The journal commits at step 291. Earlier cuts keep the previous profile. The last three cuts keep the new one.':'Seviyeyi veya çıkışı değiştirip gücü kesin. Kayıt 291. adımda kesinleşir. Daha erken kesintiler eski profili, son üç adım ise yeni profili korur.',
    'Write interruption step':'Yazmanın kesileceği adım','During write':'Yazarken','Before commit':'Kayıttan önce',
    'After commit':'Kayıttan sonra','Cut power and restart':'Gücü kes ve yeniden başlat',
    'Cold start rehearsal':'Soğuk açılış provası','6 checks':'6 test',
    'Simulate two failed starts, a minute of display checks and a power cycle. Your bench stays unchanged.':'İki başarısız açılış, bir dakikalık ekran testi ve yeniden açılış simüle edilir. Test ortamınız değişmez.',
    'Extra fault':'Ek hata','None':'Yok','Lose output inhibit at 60 s':'60. saniyede çıkış engelini kaldır',
    'Damage journal before restart':'Yeniden açmadan önce kayıtları boz','Run rehearsal':'Provayı başlat',
    'Startup supervisor':'Açılış denetimi',
    'Start a trial, inject a hang or finish the health checks. A failed confirmed start excludes that image on the next reset.':'Deneme başlatın, donmayı simüle edin veya kontrolleri tamamlayın. Onaylı sürüm bir kez açılamazsa sonraki açılışta devre dışı kalır.',
    'Trial other build':'Diğer sürümü dene','Reset':'Sıfırla','Pass checks':'Testleri geçir','+1 s healthy':'+1 sn sorunsuz',
    'Hang':'Dondur','Fail mute proof':'Sessiz mod hatası','Rescue':'Kurtarma','DSP mismatch':'DSP uyumsuzluğu',
    'Restore test DSP':'Test DSP’sini geri yükle','Audio interlock':'Ses güvenlik kilidi',
    'Verify mute, then read the route back. Only an explicit simulated unmute grants permission. A clock fault blocks the path until restart.':'Sessiz modu doğrulayıp sinyal yolunu geri okuyun. Simülasyonda sesi yalnız siz açabilirsiniz. Saat hatası yeniden başlatana kadar sinyal yolunu kilitler.',
    'Request route':'Yol iste','Mute verified':'Sessiz mod onaylı','Route verified':'Yol onaylı','Simulate unmute':'Ses açmayı dene',
    'Renew 100 ms':'100 ms yenile','Expire timer':'Süreyi bitir','Lose clock':'Saat sinyalini kes','Wrong route':'Yanlış yol',
    'Failure scenarios':'Arıza senaryoları',
    'Run each case on an isolated copy of the lab. Return to your saved bench at any time.':'Her senaryo bağımsız bir kopyada çalışır. Kayıtlı testinize istediğiniz zaman dönebilirsiniz.',
    'Event trace':'Olay kaydı','Test clock':'Test saati','New bench':'Yeni test','Tap to confirm':'Onayla',
    'Simulated values only. No sound, hardware commands or firmware installation. Time advances on actions. The clock and source format are session inputs.':'Tüm değerler simülasyondur. Ses üretilmez, donanıma komut gönderilmez ve yazılım yüklenmez. Zaman her işlemde ilerler. Saat ve kaynak biçimi bu oturuma özeldir.',
    'Confirm B after a muted 30 s trial':'30 sn sessiz denemeden sonra B’yi onayla',
    'Fall back to A after one missed startup deadline':'İlk açılış zaman aşımında A’ya dön',
    'Block both builds when A fails its mute check':'A sessiz mod testini geçemezse iki sürümü de engelle',
    'Read display digits at 59, 60 and 61 s with audio blocked':'Ses engelliyken 59, 60 ve 61. saniyede ekrandaki rakamları oku',
    'Discard RAM with journal bytes unchanged':'Kayıt baytlarına dokunmadan RAM’i temizle',
    'Recover six profiles and both exclusions after restart':'Yeniden açılışta altı profili ve iki engeli geri yükle',
    'SKIP':'ATLA','STOP':'DUR','FAIL':'HATA','PASS':'GEÇTİ','6 of 6 passed':'6 test de geçti',
    'Stopped safely at 60 s':'60. saniyede güvenle durdu','Display off, audio blocked':'Ekran kapalı, ses engelli',
    'Restart refused':'Yeniden başlatma reddedildi','Damaged journal, audio blocked':'Kayıt bozuk, ses engelli',
    'Simulation stopped':'Simülasyon durdu','Rehearsal unavailable. No result recorded.':'Prova çalıştırılamadı. Sonuç kaydedilmedi.',
    'Starting':'Açılıyor','Trial':'Deneme','Restart required':'Yeniden başlatın','Running':'Çalışıyor','Start failed':'Açılış hatası',
    'Manual rescue':'Elle kurtarma','No eligible image':'Uygun imaj yok','Platform unavailable':'Platform kullanılamıyor',
    'Heartbeat overdue':'Yaşam sinyali gecikti','Missing health proof':'Sağlık kontrolü eksik','Image changed':'İmaj değişti',
    'Interrupted start':'Açılış kesildi','History full':'Geçmiş dolu','Trial refused':'Deneme reddedildi','Invalid journal':'Kayıt geçersiz',
    'BLOCKED':'ENGELLİ','MUTED':'SESSİZ','CHECK MUTE':'SESSİZ MOD TESTİ','CHECK ROUTE':'YOL TESTİ','READY':'HAZIR','PERMITTED':'İZİN VERİLDİ',
    'Invalid journal. Start a new bench to clear it.':'Kayıt geçersiz. Temizlemek için yeni bir test başlatın.',
    'Pass three one-second checks.':'Birer saniyelik üç testi geçin.',
    'Display verified in simulation. Audio stays blocked.':'Simülasyonda ekran doğrulandı. Ses hâlâ engelli.',
    'Both builds excluded. Only the diagnostic can run.':'İki sürüm de engelli. Yalnızca tanılama çalışabilir.',
    'Check identity, board, clock and mute.':'Kimliği, kartı, saati ve sessiz modu kontrol edin.',
    'Run RAM test':'RAM testi yap','Rescue selected':'Kurtarma seçildi','Restore DSP':'DSP’yi geri yükle',
    '30 s trial':'30 sn deneme','3 s startup checks':'3 sn açılış testi','outputs inhibited':'çıkışlar engelli',
    'Trial passed. Confirm with a separate start.':'Deneme başarılı. Yeniden başlatıp onaylayın.',
    'Startup interrupted':'Açılış kesildi','Fault latched. Restart to clear the interlock.':'Hata kilidi etkin. Kilidi açmak için yeniden başlatın.',
    'Unsaved profile. Audio remains muted.':'Profil kaydedilmedi. Ses hâlâ kapalı.','Save profile':'Profili kaydet',
    'Verify the selected path before playback.':'Çalmadan önce seçili sinyal yolunu doğrulayın.','Check path':'Yolu denetle',
    'Confirm independent inhibit, DAC mute and clock.':'Bağımsız çıkış engelini, DAC sessiz modunu ve saati doğrulayın.',
    'Verify mute':'Sessiz modu doğrula','Confirm the route, format and level match.':'Yol, biçim ve seviyenin eşleştiğini doğrulayın.',
    'Verify route':'Yolu doğrula','Path verified. Still muted until you choose.':'Yol doğrulandı. Siz açana kadar ses kapalı.',
    'Simulated only. Monitoring expires after 250 ms.':'Yalnızca simülasyon. İzleme 250 ms sonra biter.','Renew proof':'Onayı yenile',
    'Draft':'Taslak','Saved':'Kayıtlı','Direct path':'Doğrudan yol','DSP bypass':'DSP devre dışı','PCM processing':'PCM işleme',
    'Lower line cap applies':'Düşük hat sınırı geçerli','Sandbox':'Deneme alanı','Tab conflict':'Sekme çakışması',
    'reload':'yenileyin','Local journal':'Yerel kayıt','Session only':'Yalnız bu oturum',
    'Finish booting before testing settings.':'Önce açılışı tamamlayın.','Expected result':'Beklenen sonuç',
    'keep the old profile':'eski profil korunur','restore your new profile':'yeni profil geri yüklenir',
    'Use + or − to stage a change first.':'Önce + veya − ile seviyeyi değiştirin.',
    'B fails once':'B bir kez açılamıyor','B failed its confirmed start. A was restored muted.':'Onaylı B açılamadı. A sessiz modda geri yüklendi.',
    'Double failure':'Çifte arıza','Both builds failed. Run the RAM display test below.':'İki sürüm de açılamadı. Aşağıdaki RAM ekran testini çalıştırın.',
    'Trial hangs':'Deneme donuyor','The old confirmation survives a failed trial.':'Deneme başarısız olursa önceki onay korunur.',
    'Both builds expect another DSP identity.':'İki sürüm de başka bir DSP kimliği bekliyor.',
    'Mute timeout':'Sessiz mod zaman aşımı','The request expired before the route changed.':'Yol değişmeden önce isteğin süresi doldu.',
    'Readback disagreed. Playback remains blocked.':'Geri okunan değer farklı. Çalma hâlâ engelli.',
    'Lost clock':'Saat kaybı','Clock lock was lost before unmute.':'Ses açılmadan önce saat kilidi kayboldu.',
    'Verified path':'Doğrulanmış yol','The path is ready. Playback still requires a user action.':'Yol hazır. Çalma için kullanıcı işlemi gerekli.',
    'The simulator could not start. Use a current browser with WebAssembly enabled.':'Simülatör açılamadı. WebAssembly destekli güncel bir tarayıcı kullanın.'
  };
  const word=s=>Object.prototype.hasOwnProperty.call(tr,s)?tr[s]:s
    .replace(/^Boot (\d+)$/,'Açılış $1').replace(/^Preferred (A|B|Rescue)$/,(_,v)=>'Öncelik '+(tr[v]||v))
    .replace(/^Excluded (none|A|B|A \+ B)$/,(_,v)=>'Engelli '+(v==='none'?'yok':v))
    .replace(/^Unexpected failure at check (\d+)$/,'$1. testte beklenmeyen hata');
  function translate(node){
    if(node.nodeType===Node.TEXT_NODE){
      const s=node.data, label=s.split(' · ').map(word).join(' · ');
      if(label!==s)node.data=label;
      return;
    }
    if(node.nodeType!==Node.ELEMENT_NODE||node.matches('canvas,svg,#trace'))return;
    // The simulator reads route.textContent when producing its raw trace.
    // Display the translated label while keeping option values and text intact.
    if(node.localName==='option'){
      const label=word(node.textContent);
      if(label!==node.textContent)node.label=label;
      return;
    }
    const a=node.getAttribute('aria-label');
    if(a&&a!==word(a))node.setAttribute('aria-label',word(a));
    for(const child of node.childNodes)translate(child);
  }
  root.lang='tr';
  document.title='X8 · Yazılım labı';
  translate(main);
  // Lab renders replace text nodes or append buttons/list items. Observing
  // only these containers and child insertions ignores our own .data writes.
  const observer=new MutationObserver(records=>{
    for(const r of records)for(const n of r.addedNodes)if(n.isConnected)translate(n);
  });
  const targets='#phase,#gate,#message,#next,#saved,#ramStatus,#epoch,#preferred,#exclude,#storage,#pending,#presets,#caseName,#clear,#checkList,#result';
  for(const control of main.querySelectorAll(targets))observer.observe(control,{childList:true});
})();
