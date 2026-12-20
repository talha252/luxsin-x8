// WebView interface strings only. The monitor, assistant and clipboard always
// work with their own original values. No storage or network is used here.
'use strict';
window.X8Locale=(()=>{
  const tr={
    'Find X8':'X8’i bul','Reconnect on launch':'Açılışta otomatik bağlan','Use saved X8':'Kayıtlı X8',
    'Saved X8':'Kayıtlı X8','Last address':'Son adres','Verified address':'Doğrulanan adres',
    'Apply on X8':'X8’e uygula',
    'Lock screen dial':'Kilit ekranı düğmesi','End session':'Oturumu bitir',
    'Check the connection on your X8.':'X8 bağlantısını kontrol et.',
    'Session ended':'Oturum bitti',
    'Return to X8 Monitor to reconnect.':'Yeniden bağlanmak için X8 Monitor’e dön.',
    'Newer events':'Yeni olaylar','Older events':'Eski olaylar','Device':'Cihaz','History':'Geçmiş','Check':'Kontrol',
    'Connection settings':'Bağlantı ayarları','Soundware, dial units and app updates':'Ekipman, ses birimi ve güncellemeler',
    'Dial units':'Ses birimi','Units':'Birim','Volume':'Ses',
    'Illustration of the X8 front panel':'X8 ön panel çizimi','LOCAL CONNECTION':'YEREL BAĞLANTI',
    'Connect your X8':'X8’e bağlan','Use the address under':'X8’deki',
    'on your X8. Keep both devices on the same Wi-Fi network.':'menüsünde yazan adresi girin. İki cihaz da aynı Wi-Fi ağına bağlı olmalı.',
    'Device IP address':'Cihazın IP adresi','Connect':'Bağlan','Checking X8…':'X8 aranıyor…',
    'Turn to adjust volume. PEQ requires a tap.':'Ses için düğmeyi çevir. PEQ dokunarak açılır.',
    'X8 changed':'X8 durumu değişti','Check volume on X8':'X8 sesini kontrol et','Checking volume…':'Ses kontrol ediliyor…',
    'Last known state':'Son bilinen durum','Turn to try':'Denemek için çevir',
    '0.14.0 · Volume knob':'0.14.0 · Ses düğmesi',
    'Unlock the knob to adjust X8 volume one step at a time. Try it in the demo first.':'X8 sesini birer kademe değiştirmek için kilidi aç. Önce demoda dene.',
    'Design a curve offline or with ChatGPT':'Çevrimdışı veya ChatGPT ile eğri tasarla',
    'Soundware':'Ekipman','App updates':'Güncellemeler','Explore demo':'Demoyu dene','Firmware lab':'Yazılım labı',
    'EQ Studio':'EQ Stüdyosu','Presets':'Profiller','Edit':'Düzenle',
    'Overview':'Genel','EQ presets':'EQ profilleri','AI EQ':'YZ ile EQ','Activity':'Etkinlik','Monitor':'İzleme',
    'Offline':'Çevrimdışı','Live':'Canlı','Stale':'Güncel değil','Connecting':'Bağlanıyor',
    'Sample data · No X8 connected':'Örnek veriler · X8 bağlı değil','Connection':'Bağlantı','Done':'Bitti',
    'Refresh status':'Durumu yenile','Disconnect':'Bağlantıyı kes','Exit demo':'Demodan çık',
    'Demo uses fictional device data. No X8 is connected.':'Demodaki veriler örnektir. X8’e bağlı değilsiniz.',
    'LAST KNOWN':'SON DEĞER','VOLUME':'SES','Raw index':'Ham değer','Volume index':'Ses kademesi',
    'INPUT':'GİRİŞ','OUTPUT':'ÇIKIŞ','Headphones':'Kulaklık','Coaxial':'Koaksiyel','Optical':'Optik',
    'Waiting for X8':'X8 bekleniyor','Empty preset bank':'Profil listesi boş','Check bypass':'Bypass kontrolü',
    'EQ on':'EQ açık','EQ off':'EQ kapalı','EQ unknown':'EQ belirsiz','On':'Açık','Off':'Kapalı','Unknown':'Bilinmiyor',
    'DSP On':'DSP açık','DSP Off':'DSP kapalı','DSP Unknown':'DSP belirsiz',
    'Last status retained':'Son durum korundu','Reading presets…':'Profiller okunuyor…','Preset read failed':'Profil okunamadı',
    'Curve not loaded':'Eğri yüklenmedi','Curve unavailable':'Eğri gösterilemiyor','No selected preset':'Profil seçilmedi',
    'Recovering connection':'Yeniden bağlanılıyor','Demo session':'Demo oturumu','Format unknown':'Biçim bilinmiyor',
    'PARAMETRIC EQ':'PARAMETRİK EQ','Edit selected EQ preset':'Seçili EQ profilini düzenle','Edit EQ':'EQ düzenle',
    'Retry':'Tekrar dene','Load curve':'Eğriyi yükle','Compare EQ':'EQ karşılaştır','USB mode':'USB modu',
    'Processing':'İşleme','Last status':'Son durum','Last read':'Son okuma',
    'Listening level':'Dinleme seviyesi','0.13.0 · Listening level':'0.13.0 · Dinleme seviyesi',
    'Estimate LYD 5 or T5 sound levels. Analyze a local music file or use a reading at your seat.':'LYD 5 veya T5 ses seviyesini tahmin et. Yerel müzik dosyasını incele veya koltukta ölçülen değeri kullan.',

    'Modeled response. Drag to inspect or enter a frequency below.':'Tahmini frekans yanıtı. İncelemek için sürükleyin veya aşağıya bir frekans girin.',
    'Inspect frequency in hertz':'İncelenecek frekans (Hz)','Local':'Yerel','Preview':'Önizleme',
    'Drag curve':'Eğriyi sürükle','or enter Hz':'veya Hz gir','Local minus reference':'Yerel − referans',
    'Below plot floor':'Grafik sınırının altında','Type':'Tür','Low pass':'Alçak geçiren','High pass':'Yüksek geçiren',
    'Band pass':'Bant geçiren','Notch':'Çentik','Peak':'Tepe','Low shelf':'Alt raf','High shelf':'Üst raf',
    'All pass':'Tüm geçiren','LP 1st':'1. derece AG','HP 1st':'1. derece YG','peaking':'Tepe',
    'Demo selection':'Demo seçimi','X8 selection':'X8 seçimi','Follow selection · unavailable':'Seçim izlenemiyor',
    'Offline. Waiting for a fresh X8 snapshot.':'Çevrimdışı. X8’den yeni veri bekleniyor.',
    'Waiting for preset data…':'Profil bilgileri bekleniyor…','The pinned preset changed. Reselect a reference.':'Sabitlenen profil değişti. Yeniden referans seçin.',
    'No presets reported.':'Cihaz profil bildirmedi.','Selection unknown. Choose a reference above.':'Seçim bilinmiyor. Yukarıdan bir referans seçin.',
    'Reference unavailable. Check its filter types and preamp.':'Referans kullanılamıyor. Filtre türlerini ve ön kazancı kontrol edin.',
    'Local profile':'Yerel profil','Demo reference':'Demo referansı','X8 reference':'X8 referansı',
    'Choose again':'Yeniden seç','Local curve · Preview only':'Yerel eğri · Yalnızca önizleme',
    'PEQ off':'PEQ kapalı','PEQ on':'PEQ açık','PEQ unknown':'PEQ belirsiz','Enable PEQ':'PEQ’yu aç',
    'Enabling PEQ…':'PEQ açılıyor…','Checking PEQ…':'PEQ kontrol ediliyor…','Check the selected preset on the X8.':'X8’de seçili profili kontrol edin.',
    'X8 selection changed. Review before enabling.':'X8 seçimi değişti. Açmadan önce kontrol edin.',
    'Couldn’t confirm PEQ. Check the X8.':'PEQ doğrulanamadı. X8’i kontrol edin.',
    'No confirmation. Refresh or use HP-EQ on the X8.':'Onay alınamadı. Yenileyin veya X8’de HP-EQ’yu açın.',
    'DSP processing is off. Check Bypass on the X8.':'DSP işleme kapalı. X8’de Bypass ayarını kontrol edin.',
    'Selected on X8':'X8’de seçili','0.12.0 · PEQ and LYD 5':'0.12.0 · PEQ ve LYD 5',
    'Enable the selected X8 preset with one tap and check the result. Explore the LYD 5 rear panel.':'X8’de seçili profili tek dokunuşla açıp sonucu kontrol edin. LYD 5’in arka panelini inceleyin.',
    'This format may bypass EQ. Showing a 48 kHz reference.':'Bu biçimde EQ devre dışı kalabilir. Referans 48 kHz.',
    'Response model':'Yanıt modeli','Filters only':'Yalnızca filtreler','With preamp':'Ön kazanç dahil',
    'Both curves include their listed preamps. Automatic compensation and analog gain are unknown.':'İki eğri de belirtilen ön kazancı içerir. Otomatik telafi ve analog kazanç bilinmiyor.',
    'Preamps are excluded so you can compare tone directly. Automatic compensation and analog gain are unknown.':'Tonu karşılaştırmak için ön kazançlar hariç tutulur. Otomatik telafi ve analog kazanç bilinmiyor.',
    'Local preamp':'Yerel ön kazanç','X8 preamp':'X8 ön kazancı','Demo preamp':'Demo ön kazancı',
    'Parametric EQ':'Parametrik EQ','Refresh presets':'Profilleri yenile','Demo presets':'Demo profilleri',
    'X8 presets':'X8 profilleri','Couldn’t load EQ':'EQ yüklenemedi','No presets reported':'Cihaz profil bildirmedi',
    'Previewing EQ leaves all X8 settings unchanged.':'EQ önizlemesi X8 ayarlarını değiştirmez.',
    'On X8':'X8’de seçili','Change preset':'Profil değiştir','Cancel preview':'Önizlemeyi kapat',
    'Last selection':'Son seçim','Last preset snapshot':'Son profil verisi','Preview only':'Yalnızca önizleme',
    'Tap a preset to preview its curve.':'Eğrisini önizlemek için bir profile dokun.',
    'Bass':'Bas','Mids':'Orta','Treble':'Tiz','Curve':'Eğri','Close':'Kapat','Clipping risk':'Kırpılma riski',
    'No reference curve for the X8 selection.':'X8’deki seçim için referans eğrisi yok.',
    'Drag to inspect the curve. Open Details to enter a frequency.':'Eğriyi incelemek için kaydır. Frekans girmek için Ayrıntılar’ı aç.',
    'Preview preset':'Profili önizle','Preview only. Choosing a preset here never applies it.':'Buradaki seçim yalnızca önizleme içindir.',
    'The reported format may bypass EQ. The curve is a reference only.':'Bu biçimde EQ devre dışı kalabilir. Eğri yalnızca referanstır.',
    'Last preset snapshot. Refresh to check for changes.':'Son profil verisi. Değişiklikleri görmek için yenileyin.',
    'The selected preset cannot be modeled.':'Seçili profil modellenemiyor.',
    'Preamp':'Ön kazanç','At':'Frekans','The modeled boost may clip a full-scale signal.':'Bu artış tam ölçekli sinyalde kırpılmaya yol açabilir.',
    'This preset could not be decoded. Select another preset.':'Bu profil çözülemedi. Başka bir profil seçin.',
    'Model includes reported preamp, excludes automatic gain compensation. The actual analog response is unknown.':'Model ön kazancı içerir. Otomatik kazanç telafisi hariçtir. Gerçek analog yanıt bilinmiyor.',
    'Missing or unsupported sample rate':'Örnekleme hızı eksik veya desteklenmiyor',
    'Missing or unsupported preamp':'Ön kazanç eksik veya desteklenmiyor','Invalid filter data':'Filtre verisi geçersiz',
    'Filter list unavailable':'Filtre listesi alınamadı','Too many filters for preview':'Önizleme için çok fazla filtre var',
    'Unstable filter calculation':'Filtre hesabı kararsız','invalid data':'geçersiz veri','unknown type':'bilinmeyen tür',
    'check frequency and sample rate':'frekansı ve örnekleme hızını kontrol edin',
    'missing or invalid Q':'Q eksik veya geçersiz','missing or invalid gain':'kazanç eksik veya geçersiz',

    'Connection check':'Bağlantı testi','Last check':'Son test','Read only':'Salt okunur','Reading…':'Okunuyor…',
    'Review':'İncele','Passed':'Başarılı','Status':'Durum','Counter':'Sayaç','Waiting':'Bekliyor','Skipped':'Atlandı',
    'The X8 changed during the check. Try again when it is idle.':'Test sırasında X8’in durumu değişti. Cihaz boştayken tekrar deneyin.',
    'Status and EQ disagree. Wait for the X8 to settle, then run the check again.':'Durum ve EQ uyuşmuyor. X8’in durumu sabitlenince testi tekrarlayın.',
    'The check stopped when the app left the foreground. Run it again.':'Uygulama arka plana geçince test durdu. Testi tekrar başlatın.',
    'The read timed out. Check Wi-Fi and retry.':'Okuma zaman aşımına uğradı. Wi-Fi bağlantısını kontrol edip tekrar deneyin.',
    'Check the X8 address and make sure both devices are on the same local network.':'X8 adresini kontrol edin. İki cihaz da aynı yerel ağda olmalı.',
    'The reply could not be decoded. Copy the report to identify the failing read.':'Yanıt çözülemedi. Hangi okumanın başarısız olduğunu görmek için raporu kopyalayın.',
    'The address did not identify a Luxsin X8. Check About → Mobile Control.':'Bu adreste Luxsin X8 bulunamadı. About → Mobile Control bölümünü kontrol edin.',
    'Local network access was denied. Check the app permissions.':'Yerel ağ erişimi reddedildi. Uygulama izinlerini kontrol edin.',
    'Read status, the change counter and EQ presets once. Your X8 settings stay unchanged.':'Durum, değişiklik sayacı ve EQ profilleri bir kez okunur. X8 ayarları değişmez.',
    'Checking status…':'Durum kontrol ediliyor…','Checking counter…':'Sayaç kontrol ediliyor…','Checking eq presets…':'EQ profilleri kontrol ediliyor…',
    'A read failed. Copy the report for the error code.':'Okuma başarısız. Hata kodu için raporu kopyalayın.',
    'The X8 answered all three reads. Some presets could not be decoded.':'X8 üç isteği de yanıtladı. Bazı profiller çözülemedi.',
    'All three reads passed. The X8 returned an empty preset bank.':'Üç okuma da başarılı. X8’in profil listesi boş.',
    'All three reads passed. Compare the selected preset with the X8.':'Üç okuma da başarılı. Seçili profili X8’dekiyle karşılaştırın.',
    'Run check':'Testi başlat','Checking…':'Kontrol ediliyor…','Run again':'Tekrar dene','Copy report':'Raporu kopyala',
    'Report excludes your IP, preset names and audio settings.':'Rapor IP adresinizi, profil adlarını ve ses ayarlarını içermez.',
    'Copied. Paste the report into the chat.':'Kopyalandı. Raporu sohbete yapıştırın.',
    'Press and hold the text below to copy it.':'Kopyalamak için aşağıdaki metne basılı tutun.',
    'Device activity':'Cihaz etkinliği','Reads':'Okuma','Reported values':'Cihaz verileri','Firmware ID':'Yazılım kimliği',
    'Sample':'Örnek','Screen brightness index':'Ekran parlaklığı kademesi','Headphone gain index':'Kulaklık kazanç kademesi',
    'Pre-out passthrough':'Sabit hat çıkışı','X8 knob step':'X8 ses adımı','PCM filter index':'PCM filtre numarası','Dynamic range mode':'Dinamik aralık modu',
    'Full snapshot':'Tam durumu okuma','Session history':'Oturum geçmişi','Only on this screen':'Yalnızca bu ekranda',
    'Enter a private IPv4 address, e.g. 192.168.1.100.':'Yerel bir IPv4 adresi girin. Örnek 192.168.1.100.',
    'X8 unreachable. Check Wi-Fi and the IP address.':'X8’e ulaşılamıyor. Wi-Fi bağlantısını ve IP adresini kontrol edin.',
    'X8 took too long to respond.':'X8 zamanında yanıt vermedi.','Monitoring paused.':'İzleme duraklatıldı.',
    'The X8 did not return a successful response.':'X8 başarılı bir yanıt döndürmedi.',
    'This address did not report a Luxsin X8.':'Bu adresteki cihaz kendisini Luxsin X8 olarak tanıtmadı.',
    'The reply did not match the expected X8 format.':'Yanıt beklenen X8 biçimiyle uyuşmuyor.',
    'A read is still finishing. Try again shortly.':'Okuma sürüyor. Biraz sonra tekrar deneyin.',
    'Local network access was denied.':'Yerel ağ erişimi reddedildi.','The response exceeds the size limit.':'Yanıt boyut sınırını aşıyor.',
    'This read is unavailable.':'Bu okuma desteklenmiyor.','Use the Android app to connect to an X8.':'X8’e bağlanmak için Android uygulamasını kullanın.',
    'Monitoring resumed':'İzleme sürdürülüyor','Connected to Luxsin X8':'Luxsin X8’e bağlanıldı',
    'The preset and status snapshots disagree. Refresh when the X8 is idle.':'Profil ile durum verileri uyuşmuyor. X8 boştayken yenileyin.',
    'Demo fixture loaded. Network disabled.':'Demo yüklendi. Ağ kapalı.',
    'Input':'Giriş','Output group':'Çıkış grubu','Format':'Biçim','Brightness':'Parlaklık','Preset':'Profil',
    'Pass':'Başarılı','Partial':'Kısmi','offline':'çevrimdışı','timeout':'zaman aşımı','wrong device':'yanlış cihaz',
    'denied':'erişim reddedildi','too large':'çok büyük','invalid host':'geçersiz adres','unsupported':'desteklenmiyor',
    'no bridge':'bağlantı yok','paused':'duraklatıldı','changed':'değişti','conflict':'uyuşmazlık','busy':'meşgul',
    'EQ library':'EQ arşivi','Resume library':'Arşive dön','Name this version':'Sürüme ad verin',
    'Listening notes':'Dinleme notları','Optional name':'İsteğe bağlı ad','Optional notes':'İsteğe bağlı notlar',
    'Versions':'Sürümler','Open library':'Arşivi aç','Library':'Arşiv',
    'New version saved on this phone.':'Yeni sürüm bu telefona kaydedildi.',
    'Could not save. Check your library or export a backup.':'Kaydedilemedi. Arşivi kontrol edin veya yedeği dışa aktarın.',
    'Version library':'Sürüm arşivi','0.11.0 · EQ library':'0.11.0 · EQ arşivi',
    'Save named versions and notes, compare two curves, import room measurements and resume A/B listening.':'Sürümleri adlandırıp not ekleyin, iki eğriyi karşılaştırın, oda ölçümlerini içe aktarın ve A/B dinlemeye devam edin.',

    'Draft':'Taslak','Local model':'Yerel model','Assistant (optional)':'Asistan (isteğe bağlı)',
    'View specs for selected model':'Seçilen modelin özelliklerini göster',
    'LISTENING ON':'DİNLEME CİHAZI','Load saved':'Kaydı aç','T5 · 3rd gen':'T5 · 3. nesil',
    'What would you change?':'Seste ne değişsin?','Describe the sound in your own words':'Nasıl bir ses istediğinizi yazın',
    'Clearer vocals':'Net vokaller','More warmth':'Sıcak ton','Less sibilance':'Yumuşak S’ler',
    'Less bass masking':'Daha az bas maskelemesi','Deeper bass':'Daha derin bas','Softer presence':'Daha yumuşak vokal',
    'Less low-mid haze':'Daha net alt orta frekanslar','Softer treble':'Yumuşak tizler','More air':'Daha ferah tizler',
    'Softer S sounds':'Daha yumuşak S sesleri','More punch':'Daha vurucu bas',
    'Adjustment strength':'Ayar yoğunluğu','Preview strength':'Önizleme yoğunluğu','Gentle':'Hafif','Standard':'Standart','Strong':'Güçlü',
    'Copy request':'İsteği kopyala','Review request':'İsteği incele','Edit request':'İsteği düzenle','Try example':'Örneği dene',
    'Paste reply':'Yanıtı yapıştır','Preview curve':'Eğriyi önizle','Design EQ':'EQ oluştur',
    'Ask ChatGPT or another assistant for a one-line X8EQ1 reply.':'ChatGPT’den veya başka bir asistandan tek satırlık X8EQ1 yanıtı isteyin.',
    'English or Turkish · Local model. Try a short request about bass, vocals, warmth or treble.':'Yerel model Türkçe ve İngilizce anlar. “Daha az bas” veya “daha net vokal” yazmayı deneyin.',
    'Compare with X8':'X8 ile karşılaştır','Compare with demo':'Demo ile karşılaştır','Save on phone':'Telefona kaydet',
    'Copy EQ':'EQ’yu kopyala','Manual export · Luxsin Batch Edit':'Manuel dışa aktarım · Luxsin Batch Edit',
    'Batch Edit replaces the selected preset. Use a new blank preset and leave Auto off. The preamp is included.':'Batch Edit seçili profilin üzerine yazar. Yeni, boş bir profil açın ve Auto seçeneğini kapalı bırakın. Ön kazanç dahildir.',
    'These changes pull in opposite directions. Choose one direction per band.':'İstekler çelişiyor. Her bant için tek yön seçin.',
    'Try a short sound request, such as “softer treble” or “daha net vokal”.':'“Tizleri yumuşat” veya “daha net vokal” gibi kısa bir istek deneyin.',
    'I couldn’t tell which direction you wanted. Try a shorter request.':'Değişimin yönü belirsiz. Daha kısa bir istek deneyin.',
    'Paste just one X8EQ1 line with one to four supported goals.':'1–4 geçerli hedef içeren tek bir X8EQ1 satırı yapıştırın.',
    'The draft did not pass response validation. Try fewer changes.':'Taslak doğrulanamadı. Daha az değişiklik deneyin.',
    'This reply is for a different device. Select the matching model first.':'Bu yanıt başka bir cihaz için. Önce doğru modeli seçin.',
    'The reply matches this model. Preview it when ready.':'Yanıt bu modelle uyumlu. Şimdi önizleyebilirsiniz.',
    'Copied. Paste into your assistant and return with its X8EQ1 line.':'Kopyalandı. Asistana yapıştırın ve X8EQ1 satırını buraya getirin.',
    'Select and copy the request below.':'Aşağıdaki isteği seçip kopyalayın.',
    'Example only. No assistant was contacted.':'Bu yalnızca bir örnek. Asistana istek gönderilmedi.',
    'Imported':'İçe aktarıldı','Saved':'Kayıtlı','Adjusted':'Düzenlendi','Margin':'Pay','Bands':'Bant',
    '48 kHz model · Margin includes preamp. No room measurements.':'48 kHz model · Pay ön kazancı içerir. Oda ölçümü yok.',
    '48 kHz model · Margin includes preamp. Actual level unknown.':'48 kHz model · Pay ön kazancı içerir. Gerçek seviye bilinmiyor.',
    'Connect your X8 to apply this EQ.':'Bu EQ’yu uygulamak için X8’e bağlanın.',
    'Copied 10 bands and preamp. Use a new blank preset in Luxsin Batch Edit.':'10 bant ve ön kazanç kopyalandı. Luxsin Batch Edit’te yeni, boş bir profil kullanın.',
    'Select the Batch Edit text below to copy.':'Kopyalamak için aşağıdaki Batch Edit metnini seçin.',

    'Reference model':'Referans model','Active nearfield monitor':'Aktif yakın alan monitörü',
    'Woofer':'Bas sürücü','5 in':'5 inç','Amplifiers':'Amfiler','Crossover':'Geçiş','Frequency range':'Frekans aralığı',
    '±3 dB at 85 dB':'85 dB’de ±3 dB','Maximum SPL':'En yüksek SPL','Pair at 1 m':'1 m’de çift',
    'Inputs':'Girişler','Balanced XLR · RCA':'Dengeli XLR · RCA','RCA is unbalanced':'RCA dengesizdir',
    'Drivers':'Sürücüler','MSP woofer · soft dome':'MSP bas · yumuşak kubbe','Enclosure':'Kabin',
    'Rear port · two-way':'Arka port · iki yollu','Amplification':'Güç katı','Class D':'D sınıfı',
    '50 W per driver':'Sürücü başına 50 W','Size per monitor':'Boyutlar','Width × height × depth':'En × boy × derinlik',
    'Weight':'Ağırlık','5.7 kg each':'Her biri 5,7 kg','Rear panel':'Arka panel',
    'Tap a switch':'Bir anahtara dokun','LYD 5 switch guide':'LYD 5 anahtar kılavuzu','Illustration':'Örnek',
    'Position':'Konum','Wall':'Duvar','Free':'Serbest','Rear wall ≤ 50 cm':'Arka duvar ≤ 50 cm','All walls > 50 cm':'Tüm duvarlar > 50 cm',
    'Bass extension':'Bas uzantısı','Less deep bass · More headroom':'Daha az derin bas · Daha yüksek çıkış',
    'Deeper bass · Less headroom':'Daha derin bas · Daha düşük çıkış','Standard bass extension':'Standart bas uzantısı',
    'Sound balance':'Ses dengesi','Bright':'Parlak','Neutral':'Nötr','Dark':'Koyu','Less bass · More treble':'Daha az bas · Daha çok tiz',
    'No tilt':'Dengeli','More bass · Less treble':'Daha çok bas · Daha az tiz','Sensitivity':'Hassasiyet',
    'Higher input sensitivity':'Yüksek giriş hassasiyeti','Reference sensitivity':'Referans hassasiyeti','Lower input sensitivity':'Düşük giriş hassasiyeti',
    'Standby mode':'Bekleme modu','Stays awake':'Açık kalır','Sleeps when idle':'Sinyal yokken uyur','Auto':'Otomatik',
    'The published range describes the speaker. Placement and room reflections change what you hear at the listening position.':'Belirtilen aralık hoparlöre aittir. Yerleşim ve odadaki yansımalar dinleme noktasında duyduğunuz sesi değiştirir.',
    '3rd generation · Closed-back headphones':'3. nesil · Kapalı kulaklık','Impedance':'Empedans','At 1 mW':'1 mW’ta',
    'Published range':'Üretici aralığı','Tolerance unspecified':'Tolerans belirtilmemiş','Design':'Tasarım',
    'Over-ear · closed':'Kulak çevreleyen · kapalı','Angled Tesla pair':'Açılı iki Tesla sürücü',
    'Cable':'Kablo','1.4 m · detachable':'1,4 m · çıkarılabilir','Wired on both sides':'İki taraftan bağlantılı',
    'Plug':'Fiş','6.35 mm adapter':'6,35 mm adaptör','Pads':'Pedler','Memory foam':'Hafızalı köpük',
    'Replaceable leatherette':'Değiştirilebilir suni deri','Without cable':'Kablosuz ağırlık','Article number':'Ürün numarası',
    'Understanding sensitivity':'Hassasiyet ne anlama gelir?','100 dB SPL at 1 mW':'1 mW’ta 100 dB SPL',
    'This rating describes the manufacturer’s test condition. The X8 volume index alone cannot tell you the power delivered or sound pressure at your ear.':'Bu değer üreticinin test koşulları için geçerlidir. X8’in ses kademesi tek başına kulaklığa verilen gücü ya da kulağınızdaki ses basıncını göstermez.',
    'The published endpoints give no indication of how much bass or treble you hear. Pad wear and fit can change the seal.':'Frekans sınırları ne kadar bas veya tiz duyacağınızı göstermez. Pedin aşınması ve oturuşu yalıtımı değiştirir.',
    'The T5 and LYD 5 have different rating conditions. Their published ranges cannot be compared as two measured EQ curves.':'T5 ve LYD 5 farklı koşullarda test edilir. Üretici aralıkları ölçülmüş iki EQ eğrisi gibi karşılaştırılamaz.',
    'Specifications':'Teknik özellikler','Manufacturer data':'Üretici verileri','Compare a local profile':'Yerel profili karşılaştır',
    'Sources':'Kaynaklar','Vocal':'Vokal','Balanced':'Dengeli','Bass trim':'Bas azalt',
    'Dynaudio LYD user manual · DSP settings, page 19':'Dynaudio LYD kılavuzu · DSP ayarları, sayfa 19',
    'global.beyerdynamic.com/p/t5 · Technical data and FAQ':'global.beyerdynamic.com/p/t5 · Teknik bilgiler ve SSS',

    'Couldn’t reach GitHub. Check the internet connection and try again.':'GitHub’a ulaşılamadı. İnternet bağlantısını kontrol edip tekrar deneyin.',
    'GitHub denied access or the release was missing. Check token expiry and repository access.':'GitHub erişimi reddetti veya sürüm bulunamadı. Anahtar süresini ve depo erişimini kontrol edin.',
    'The release failed verification. Check again before installing.':'Sürüm doğrulanamadı. Kurmadan önce tekrar kontrol edin.',
    'The phone could not open its secure storage. Reconnect with a new token.':'Telefon güvenli depolamayı açamadı. Yeni bir anahtarla tekrar bağlanın.',
    'Couldn’t save the update. Check available storage.':'Güncelleme kaydedilemedi. Boş alanı kontrol edin.',
    'Update check failed. Check again or reconnect.':'Güncelleme kontrolü başarısız oldu. Tekrar deneyin veya yeniden bağlanın.',
    'Android couldn’t finish installing. Check permissions and try again.':'Android kurulumu tamamlayamadı. İzinleri kontrol edip tekrar deneyin.',
    'Installation cancelled. You can retry below.':'Kurulum iptal edildi. Aşağıdan tekrar deneyebilirsiniz.',
    'The feed has an older release. Your installed app stays in place.':'Kaynakta eski bir sürüm var. Kurulu sürüm korunuyor.',
    'UPDATE READY':'GÜNCELLEME HAZIR','Verification details':'Doğrulama ayrıntıları','Connect GitHub':'GitHub’a bağlan',
    'Use a fine-grained token for':'Ayrıntılı izinli bir erişim anahtarı oluşturun. Yalnızca',
    '. Select only this repository and give':' deposunu seçin ve',
    'read-only access.':'için salt okuma izni verin.','Create token on GitHub':'GitHub’da anahtar oluştur',
    'Connect on this phone':'Bu telefondan bağlan','Enter the token only in the Android dialog. Connecting enables automatic updates, including over mobile data.':'Anahtarı yalnızca Android iletişim kutusuna girin. Bağlanınca mobil veri dahil tüm ağlarda otomatik güncellemeler açılır.',
    'Automatic updates':'Otomatik güncellemeler','Check now':'Şimdi kontrol et','Replace token':'Anahtarı değiştir',
    'Private repository':'Özel depo','Create a new token':'Yeni anahtar oluştur',
    'Only X8 Monitor updates. X8 firmware and audio settings stay untouched.':'Yalnızca X8 Monitor güncellenir. X8’in yazılımı ve ses ayarları değişmez.',
    'Audio rack':'Ses paneli','Rack':'Panel','Visualizer':'Görselleştirici','Visuals':'Görsel','Turn or slide':'Çevir veya kaydır',
    'Start here':'Buradan başla','Listening tips':'Dinleme önerileri','Manual preamp':'Manuel ön kazanç',
    'For YouTube speech. If voices sound thin, try Gentle.':'YouTube anlatımları için. Sesler ince gelirse Hafif’i deneyin.',
    'For a fuller crowd. Try Gentle if whistles sound sharp.':'Daha dolgun tribün sesi için. Düdükler tiz gelirse Hafif’i deneyin.',
    'For natural vocals. Try Standard if bass still covers the singer.':'Doğal vokaller için. Bas hâlâ vokali bastırıyorsa Standart’ı deneyin.',
    'For podcasts and softer S sounds. Try Gentle if voices feel too close.':'Podcast ve daha yumuşak S sesleri için. Konuşma çok yakında hissediliyorsa Hafif’i deneyin.',
    'For crowd detail. Try Standard if chants feel distant.':'Tribündeki ayrıntılar için. Tezahürat uzak gelirse Standart’ı deneyin.',
    'For warm vocals. Try Standard if bass still masks the words.':'Sıcak vokaller için. Bas hâlâ sözleri bastırıyorsa Standart’ı deneyin.',
    'Demo preview':'Demo önizleme',
    'Listening presets':'Dinleme profilleri','Speech':'Konuşma','Stadium':'Stadyum','Music':'Müzik',
    'Clear narration':'Net anlatım','Fuller chants and claps':'Canlı tezahürat ve alkış','Vocals with natural warmth':'Doğal ve net vokaller',
    'Modeled response. Drag to inspect.':'Tahmini frekans yanıtı. İncelemek için sürükleyin.',
    'Details':'Ayrıntılar','Custom EQ':'Özel EQ','Fewer details':'Ayrıntıları gizle',
    'Modes':'Modlar','Listening modes':'Dinleme modları',
    'Live A/B':'Canlı A/B',
    'A preview may be active. EQ Studio → Live A/B → Hear A':'Önizleme açık olabilir. EQ Stüdyosu → Canlı A/B → A’yı dinle',
    '0.28.0 · AI EQ Assistant':'0.28.0 · YZ EQ Asistanı',
    'Review changes against your current curve, optionally ask ChatGPT and check Live EQ timing. Drafts stay with their output. Interrupted blind tests guide you back to the saved sound.':'Önerileri mevcut eğrinle karşılaştır, istersen ChatGPT’ye sor ve canlı EQ gecikmesini incele. Her çıkışın taslakları ayrı tutulur. Test kesilirse kayıtlı sese nasıl döneceğini görebilirsin.',
    '0.27.0 · EQ Studio':'0.27.0 · EQ Stüdyosu',
    'Edit presets and review AI suggestions in one place. Zoom in, adjust each band, save snapshots and compare by ear with blind A/B.':'Profilleri düzenle ve yapay zekâ önerilerini aynı ekranda incele. Yakınlaştır, bantları ayarla, taslakları kaydet ve kör A/B testiyle dinleyerek karşılaştır.',
    '0.26.0 · Audio rack':'0.26.0 · Ses paneli',
    'Meter the room with your phone microphone. Find settings by icon and check for signed updates on launch.':'Telefon mikrofonuyla odadaki sesi ölç. Ayarları simgelerle bul ve açılışta imzalı güncellemeleri kontrol et.',
    'GitHub release unavailable. Try again later.':'GitHub sürümüne ulaşılamıyor. Daha sonra tekrar deneyin.',
    'Verifying the GitHub release…':'GitHub sürümü doğrulanıyor…',
    'Check on launch':'Açılışta kontrol et',
    'Checks when the app opens. Downloads verified updates over Wi-Fi or mobile data. Tap to install.':'Açılışta kontrol eder. Doğrulanmış güncellemeleri Wi-Fi veya mobil veriyle indirir. Yüklemek için dokunun.',
    'Confirm installation in Android.':'Android’de yüklemeyi onaylayın.',
    '0.25.0 · Touch EQ':'0.25.0 · Dokunmatik EQ',
    'Choose a band and swipe vertically for gain or sideways for frequency. Tap a value to fine-tune it. Open More for Q and preamp.':'Bant seçip kazanç için dikey, frekans için yatay kaydır. İnce ayar için değere dokun. Q ve ön kazanç için Ayarlar’ı aç.',
    '0.24.1 · EQ tutorial':'0.24.1 · EQ rehberi',
    'EQ tutorial':'EQ rehberi',
    'Practice offline':'Çevrimdışı dene',
    'Practice editing a band, checking headroom, comparing A and B and reviewing Apply offline. Open the book in the EQ editor or find EQ tutorial in Soundware. This update also fixes preview checks and cached update notes.':'Bant düzenlemeyi, ön kazancı ayarlamayı, A ve B’yi karşılaştırmayı ve uygulama adımlarını çevrimdışı dene. EQ düzenleyicideki kitap simgesine dokun veya Ekipman bölümünden EQ rehberini aç. Önizleme kontrolleri ve önbellekteki güncelleme notları da düzeltildi.',
    '0.24.0 · EQ editor':'0.24.0 · EQ düzenleyici',
    'Tap the curve in Overview to edit a copy of the selected preset. Compare the original and edited sound with live preview. Apply on X8 reuses a match or creates a new preset without overwriting the original.':'Seçili profilin bir kopyasını düzenlemek için Genel bakış ekranındaki eğriye dokun. Canlı önizlemeyle değişiklikten önceki ve sonraki sesi karşılaştır. X8’e uygula, eşleşen profili kullanır veya özgün profili koruyarak yeni bir profil oluşturur.',
    '0.23.3 · X8 dB and profiles':'0.23.3 · X8 dB ve profiller',
    'The dial and widget now show X8 dB. XLR shows the LYD 5 estimate and headphones show T5 gain. Adjust the speaker model in Listening level.':'Ses düğmesi ve widget artık X8 seviyesini dB olarak gösterir. XLR çıkışında LYD 5 tahminini, kulaklıkta T5 kazancını görürsün. Hoparlör modelini Dinleme seviyesi ekranından ayarla.',
    '0.23.2 · Home screen dial':'0.23.2 · Ana ekran düğmesi',
    'Add X8 Monitor from Android Widgets. Tap the dial for Overview, use the larger knob and tap a processing icon to switch it on or off. Green shows a confirmed setting.':'Android widget menüsünden X8 Monitor’ü ekle. Genel bakış için düğmeye dokun. Büyük düğmeyle sesi ayarla. İşlem simgelerine dokunarak aç veya kapat. Yeşil, ayarın doğrulandığını gösterir.',
    '0.23.1 · Direct EQ':'0.23.1 · Doğrudan EQ',
    'Overview fits on one screen. Apply on X8 reuses a matching preset or creates a new one, then verifies the selection.':'Genel bakış tek ekrana sığar. X8’e uygula, eşleşen profili kullanır veya yeni bir profil oluşturur ve seçimi doğrular.',
    'Select on X8':'X8’de seç',
    '0.23.0 · Processing and controls':'0.23.0 · Ses işleme ve ayarlar',
    'See live Processing on Overview. Open Controls for Bluetooth, the display, audio and Advanced settings. Activity → Device includes identity checks and file downloads.':'Genel ekranında Ses işleme değerlerini anlık gör. Bluetooth, ekran, ses ve gelişmiş seçenekler için Ayarlar’ı aç. Etkinlik → Cihaz bölümünde kimliği doğrula veya dosya indir.',
    '0.22.0 · Remember my X8':'0.22.0 · X8’imi hatırla',
    'Connect once to verify your X8. The app remembers its address and checks the same device on launch. Find X8 looks for local announcements when the IP changes.':'X8’i doğrulamak için bir kez bağlan. Uygulama adresi kaydeder ve açılışta aynı cihazı kontrol eder. IP değişirse X8’i bul seçeneği yerel ağ duyurularını arar.',
    '0.21.0 · Live EQ':'0.21.0 · Canlı EQ',
    'Open Live A/B in EQ or AI EQ. Compare your draft with the selected preset, edit the curve and save a new copy. Presets includes phone backups and recovery.':'EQ veya AI EQ ekranından Canlı A/B’yi aç. Taslağını seçili profille karşılaştır, eğriyi düzenle ve yeni kopya kaydet. Profiller bölümünde telefona yedekleyebilir ve yedekten kopya oluşturabilirsin.',
    '0.20.0 · X8 controls':'0.20.0 · X8 ayarları',
    'Tap Controls above the dial for audio, input and lights. Review each change before applying it. AI EQ now compares your draft with the selected preset and your A/B choices.':'Ses, giriş ve ışıklar için düğmenin üstündeki Ayarlar’a dokun. Her değişikliği uygulamadan önce incele. YZ ile EQ, taslağını seçili profille ve A/B tercihlerinle karşılaştırır.',
    '0.19.0 · Listening modes':'0.19.0 · Dinleme modları',
    'Switch saved presets in Overview → Modes. The dial waits until you lift to reload curves. See processing and dial timing in Activity → Audio.':'Genel → Modlar’dan kayıtlı profili değiştir. Eğri, parmağını kaldırınca yenilenir. Ses işlemeyi ve düğme gecikmesini Etkinlik → Ses’te gör.',
    '0.18.1 · Direct dial':'0.18.1 · Ses düğmesi',
    'Turn the dial without unlocking each time. Mark your usual setting in Units or check the X8 display to estimate LYD 5 listening level.':'Her seferinde kilit açmadan düğmeyi çevir. Birimler’de normal seviyeni kaydet veya LYD 5 seviye tahmini için X8 ekranını kontrol et.',
    '0.18.0 · Listening controls':'0.18.0 · Dinleme kontrolleri',
    'Start a 30-minute lock screen dial from Live. AI EQ opens Luxsin and checks your saved preset. Pin stereo meters to Overview from Visuals.':'Canlı menüsünden 30 dakikalık kilit ekranı düğmesini aç. YZ ile EQ, Luxsin’i açıp kaydettiğin profili kontrol eder. Görsel menüsünden stereo göstergeleri Genel ekranına sabitle.',
    '0.17.3 · Volume and EQ':'0.17.3 · Ses ve EQ',
    'Turn the rim or slide the center. Small movements are filtered and sustained motion changes volume faster. AI EQ marks the starting strength and explains the preamp.':'Çemberi çevirin veya ortada yukarı ya da aşağı kaydırın. Küçük hareketler süzülür, sürekli harekette ses daha hızlı değişir. YZ ile EQ, başlangıç ayarını gösterir ve ön kazancı açıklar.',
    '0.17.2 · Listening presets':'0.17.2 · Dinleme profilleri',
    'Preview Speech, Stadium or Music in AI EQ. Each has a separate tuning for the LYD 5 and T5.':'YZ ile EQ’da Konuşma, Stadyum veya Müzik profilini deneyin. Her profil LYD 5 ve T5 için ayrı ayarlandı.',
    '0.17.1 · Quiet updates':'0.17.1 · Sessiz güncellemeler',
    'Get one notice per new verified version. See the installed and published versions here.':'Doğrulanan her yeni sürüm için tek bildirim al. Kurulu ve yayımlanan sürümleri burada karşılaştır.',
    'Installed':'Kurulu','On GitHub':'GitHub’da','Last known on GitHub':'GitHub’da son görülen',
    'Last successful check':'Son başarılı kontrol','Last attempt':'Son deneme',
    'Allow quiet notifications':'Sessiz bildirimlere izin ver',
    '0.17.0 · Volume dial':'0.17.0 · Ses düğmesi',
    'Keep turning to change volume as the X8 confirms each step. Tap Units to switch between estimated SPL, percentage and X8 index.':'Düğmeyi çevirmeye devam ettikçe X8 her adımı doğrulayarak sesi ayarlar. Tahmini SPL, yüzde ve X8 kademesi arasında geçiş için Birim’e dokun.',
    '0.16.0 · Visualizer':'0.16.0 · Görselleştirici',
    'Turn the textured dial with smooth visual feedback. Explore the 3D spectrum, EQ curves and twin VU meters.':'Hareketinizi izleyen dokulu ses düğmesini çevirin. 3B spektrumu, EQ eğrilerini ve çift VU göstergesini keşfedin.',
    '0.15.0 · Startup updates':'0.15.0 · Açılışta güncelleme',
    'Each launch checks for approved builds. Android may ask for confirmation before installing.':'Her açılışta onaylı sürümler kontrol edilir. Android kurulum öncesinde onay isteyebilir.',
    'What’s new':'Yenilikler','0.10.0 · Soundware':'0.10.0 · Ekipman',
    'Open LYD 5 and T5 specifications offline, compare profiles and get verified app updates.':'LYD 5 ve T5 özelliklerini çevrimdışı inceleyin, profilleri karşılaştırın ve doğrulanmış güncellemeleri alın.',
    '0.9.0 · Overview':'0.9.0 · Genel görünüm','Signal routing, on-demand EQ preview and clearer connection status.':'Sinyal yolu, isteğe bağlı EQ önizlemesi ve daha anlaşılır bağlantı durumu.',
    '0.8.0 · AI EQ':'0.8.0 · YZ ile EQ','Design drafts with ChatGPT, MCP or the on-device model.':'ChatGPT, MCP veya cihazdaki modelle taslak oluşturun.',
    'Android update service unavailable.':'Android güncelleme hizmeti kullanılamıyor.',
    'Verified':'Doğrulandı','Automatic':'Otomatik','Paused':'Duraklatıldı','Set up':'Kurulum',
    'Open X8 Monitor on Android to manage updates.':'Güncellemeleri yönetmek için Android’de X8 Monitor’ü açın.',
    'Checking the private release and verifying files…':'Özel sürüm kontrol ediliyor ve dosyalar doğrulanıyor…',
    'A verified app update is ready.':'Doğrulanmış uygulama güncellemesi hazır.',
    'Set up automatic app updates.':'Otomatik uygulama güncellemelerini ayarlayın.',
    'You have the latest release.':'En son sürümü kullanıyorsunuz.','Ready to check for updates.':'Güncellemeleri kontrol etmeye hazır.',
    'Finish setup':'Kurulumu tamamla',
    'Checks on every launch and every 15 minutes while open, including on mobile data. One notice per new verified version. Android may ask before installing.':'Her açılışta ve uygulama açıkken 15 dakikada bir kontrol eder. Mobil veride de çalışır. Doğrulanan her yeni sürüm için tek bildirim gelir. Android yükleme için onay isteyebilir.',
    'Daily background checks use unmetered networks.':'Günlük arka plan kontrolleri kotasız ağlarda yapılır.',
    'Automatic updates are paused. Check now uses your current connection.':'Otomatik güncellemeler duraklatıldı. Şimdi kontrol et, mevcut bağlantıyı kullanır.',
    'Allow installs in Android':'Android’de yüklemeye izin ver',
    'Installing…':'Yükleniyor…',
    'Android is installing the verified update. It may ask for confirmation.':'Android doğrulanmış güncellemeyi yüklüyor. Onay isteyebilir.',
    'Android may ask for confirmation.':'Android onay isteyebilir.',
    'Allow installs from X8 Monitor, then return to continue.':'X8 Monitor’e yükleme izni verin ve devam etmek için uygulamaya dönün.',
    'Install update':'Güncellemeyi yükle','Open Android settings':'Android ayarlarını aç'
  };
  const lookup=text=>Object.prototype.hasOwnProperty.call(tr,text)?tr[text]:text;
  function translated(s,el){
    if(el.matches('.formatLine strong')&&window.Monitor?.view()?.state?.audioFormat)return s;
    if(el.matches('#referencePreset option[value="auto"]')&&s.startsWith('Follow · '))return 'İzle · '+s.slice(9);
    if(el.classList.contains('comparison')&&s.startsWith('Dashed · '))return 'Kesikli · '+s.slice(9);
    if(el.id==='aiGoals')return s.split(' · ').map(lookup).join(' · ');
    if(s==='Monitor'&&el.closest('.logo'))return s;
    if(lookup(s)!==s)return lookup(s);
    if(s.startsWith('Automatic preamp is enabled. '))return 'Otomatik ön kazanç açık. '+lookup(s.slice('Automatic preamp is enabled. '.length));
    if(s.startsWith('Preset read failed. '))return 'Profil okunamadı. '+lookup(s.slice('Preset read failed. '.length));
    if(/^Filter \d+ · /.test(s))return s.split('. ').map(line=>line.replace(/^Filter (\d+) · (.+)$/,(_,n,detail)=>'Filtre '+n+' · '+lookup(detail))).join('. ');
    if(el.closest('#checkRows'))return s.replace(/^(.*) · (\d+ ms)$/,(_,a,b)=>lookup(a)+' · '+b)
      .replace(/^(\d+) presets? · (\d+) unreadable · (\d+) reconnects?$/,'$1 profil · $2 okunamadı · $3 yeniden bağlantı');
    if(el.id==='detail')return s.replace(/Last snapshot (\d+) s ago/,'Son durum $1 sn önce').replace('Use only on trusted networks. Volume, modes, PEQ and Controls can change X8 settings.','Güvenilir ağlarda kullanın. Ses, modlar, PEQ ve Ayarlar X8’i kontrol eder.');
    if(el.id==='bannerText')return s.replace(/^Last known state · (\d+) s ago\. (.*?)( Retrying automatically\.| The address may have changed\.)$/,
      (_,n,err,tail)=>'Son durum · '+n+' sn önce. '+lookup(el.dataset.reason||err).split('. ')[0].replace(/\.$/,'')+'.'+(tail.includes('Retrying')?' Otomatik yeniden deneniyor.':' Adres değişmiş olabilir.'));
    if(el.closest('#sessionLink,.event'))return s.replace(/^Counter changed · /,'Sayaç değişti · ').replace(/^([^·]+) · /,(_,label)=>lookup(label)+' · ');
    if(el.id==='releaseHash')return s.replace('Same package and signing certificate','Aynı paket ve imzalama sertifikası');
    if(/^Modeled EQ filter curve at /.test(s))return s.replace(/^Modeled EQ filter curve at (\d+) Hz, preamp excluded. Horizontal axis in hertz.$/,'$1 Hz’de tahmini EQ eğrisi. Ön kazanç hariç. Yatay eksen Hz cinsinden.');
    return s.replace(/^(\d+) s ago$/,'$1 sn önce').replace(/^Preset index (\d+)$/,'Profil numarası $1')
      .replace(/^Filters only · /,'Yalnız filtre · ').replace(/^Auto preamp /,'Oto ön kazanç ').replace(/^Preamp /,'Ön kazanç ')
      .replace(/^Filter bank · /,'Filtreler · ').replace(/^Display clipped at (.+) to (.+) dB.$/,'Grafik $1 ile $2 dB arasında gösteriliyor.')
      .replace(/^(.* dB) · Auto$/,'$1 · Otomatik');
  }
  // Only localize visible UI strings and accessibility metadata, never form
  // values, protocol blocks, user names, release notes or the bilingual hub.
  const exclude='#listeningHub,[translate="no"],[data-lang],script,style,pre,code,.key,#localPreset option,#referencePreset option:not([value="auto"]):not([value="changed"]),#releaseNotes,#releaseName';
  const attrs=['aria-label','placeholder','title'];
  let lang='en';
  const original=new WeakMap();
  function localize(node,key){
    const owner=key?node:node.parentElement;
    if(!owner||owner.closest(exclude)||(!key&&owner.closest('textarea')))return;
    const current=key?node.getAttribute(key):node.data;
    if(!current||!current.trim())return;
    const memo=original.get(node)?.[key];
    if(memo&&memo.result===current&&lang==='tr')return;
    const source=memo&&memo.result===current?memo.source:current;
    if(!key&&owner.matches('#examples button'))owner.dataset.prompt=source;
    const result=lang==='en'?source:source.replace(/\S(?:[\s\S]*\S)?/,s=>translated(s,owner));
    if(result===current)return;
    if(lang==='tr'){
      if(!original.has(node))original.set(node,{});
      original.get(node)[key]={source,result};
    }else if(memo)delete original.get(node)[key];
    if(key)node.setAttribute(key,result);else node.data=result;
  }
  function scan(root){
    if(!root?.isConnected)return;
    if(root.nodeType===Node.TEXT_NODE){localize(root,'');return;}
    if(root.nodeType!==Node.ELEMENT_NODE||root.matches(exclude))return;
    for(const name of attrs)if(root.hasAttribute(name))localize(root,name);
    // SVG paths and tick values are numeric. Only localize the graphic label.
    if(root.localName==='svg')return;
    for(const node of root.childNodes)scan(node);
  }
  const options={childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:attrs};
  const watcher=new MutationObserver(records=>{
    for(const r of records){
      if(r.type==='childList'){for(const node of r.addedNodes)scan(node);}
      else if(r.type==='attributes')localize(r.target,r.attributeName);
      else scan(r.target);
    }
  });
  function set(code){
    watcher.disconnect();
    lang=code==='tr'?'tr':'en';
    document.documentElement.lang=lang;
    scan(document.body);
    if(lang==='tr'&&document.body)watcher.observe(document.body,options);
    return lang;
  }
  return Object.freeze({start:set,set,get:()=>lang});
})();
