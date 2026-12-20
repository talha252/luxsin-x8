# X8 Monitor · Your first EQ edit

[Practice in English](#practice-offline) · [Türkçe rehber](#türkçe-rehber) · [Listen on the X8](#listen-on-the-x8) · [Recover](#if-something-changes) · [App guide](../GUIDE.md)

**Try one change at a time.** Imagine that a familiar voice sounds boxy. Use the example below to learn what a cut around 340 Hz looks like. Your room, speakers and headphones may need a different change.

**Using v0.27.0 or later?** Start with the five-step practice lesson below. Then open [EQ Studio](#practice-in-eq-studio) to try the graph, history and AI tools. The earlier screenshots come from v0.24.1 and v0.25.0. [Check your installation](../android/docs/MIGRATION.md) if the controls differ. Practice runs silently, leaves the microphone off and changes nothing on the X8 or in your library.

## Practice offline

Choose **EQ tutorial** on the welcome screen. Already connected? Open the top **… → Soundware → EQ tutorial** or tap the book in the EQ editor. Opening the book keeps the current draft and turns Live off. If it is disabled, finish the current operation or restore the preview first.

| 1 · Open the book beside AI EQ | Start the Studio exercise |
| --- | --- |
| [![Welcome screen with the green book next to AI EQ](../reports/welcome-0241.png)](../reports/welcome-0241.png) | [![Introduction showing a cut at 340 Hz](../reports/tutorial-0241.png)](../reports/tutorial-0241.png) |
| Choose **TR** for Turkish. No connection is needed. | Tap **Try the editor**. The dashed line shows the original. |

### 2 · Change a single band

1. Tap the round **1** under the graph. Leave frequency at **340 Hz** and Q at **1.4**.
2. Swipe down on an empty part of the graph. Watch **Gain** move from **−1.5** toward **−4 dB**. Your first movement locks the direction, so a slight sideways slip leaves frequency unchanged. Lift and start a new swipe to change direction.
3. Tap **Gain**. Tap the ruler to the left of center to cut another **0.1 dB** or to the right to add it back. Stop at **−4.0 dB**. The ruler also slides. When **Frequency** is highlighted, each step is **1 Hz**.
4. For exact entry, open **More**, type **−4** under **Gain (dB)** and tap **Done**. This closes the settings panel. **Show me the edit** loads the same example if you want to see the result first.

| 2 · Find the dip in the gold line | 3 · Lower the preamp |
| --- | --- |
| [![Band 1 set to 340 Hz, minus 4 dB and Q 1.4](../reports/practice-25.png)](../reports/practice-25.png) | [![Preamp at zero with a suggested trim of minus 4.3 dB](../reports/headroom-25.png)](../reports/headroom-25.png) |
| Try **Undo**, then **More → Redo**. **More → Bypass** turns just the selected band off and on. | The exercise sets preamp to 0 dB. Tap **Set to −4.3 dB**, then **Next**. |

**What the controls mean**

| Control | What to watch |
| --- | --- |
| Frequency | Left moves toward bass, right toward treble. A peak changes the region around its center. |
| Gain | Up boosts. Down cuts. The edit above takes another 2.5 dB off the first filter. |
| Q | On a peak, higher Q narrows the change. Lower Q spreads it over more frequencies. |
| Shelf | A low shelf shapes frequencies below its transition. A high shelf shapes frequencies above it. |
| Preamp | Moves the overall level. The graph shows filter shape before preamp. The headroom line includes the trim. |

### 3 · Why does a cut still need headroom?

The example also boosts 90 Hz by **2.5 dB** and 2.1 kHz by **1.8 dB**. The app reserves their sum, **4.3 dB**, even though they peak in different places. This conservative check explains why the suggested trim can exceed the highest point on the graph. It cannot measure actual clipping or listening level. If the required reduction exceeds 15 dB, reduce the boosts or use **Review fix**. Check each proposed reduction and the new preamp before choosing **Adjust copy**. Only the draft changes. [All field limits](../GUIDE.md#change-one-band)

### 4 and 5 · Compare, keep a copy and switch back

| 4 · Compare the shapes | 5 · Rehearse saving |
| --- | --- |
| [![B selected and the edited dip highlighted](../reports/compare-0241.png)](../reports/compare-0241.png) | [![Practice-only action for creating a new preset](../reports/review-0241.png)](../reports/review-0241.png) |
| Tap **B · Edited**, then **A · Original**. The solid line follows the selected version. | Tap **Create & apply**, **Return to original**, then **Select on X8**. The simulated count stays at two. |

**Finish** or **Close** clears the example. You can repeat the exercise whenever you like.

## Practice in EQ Studio

After the lesson, choose **Explore demo → EQ Studio → Edit** to try a longer session. The demo stays silent. On a connected X8, keep **Live** off while learning the graph.

| 1 · Find the band | 2 · Expand the graph |
| --- | --- |
| [![Studio editor with the second band selected at 310 Hz](../reports/studio-27.png)](../reports/studio-27.png) | [![Full-screen graph with four colored band responses and a ruler](../reports/graph-27.png)](../reports/graph-27.png) |
| This simulated preset starts with band 2 at 310 Hz, −2.2 dB and Q 1.35. | The expand icon sits beside **Look**. All three fine controls stay available in full screen. |

1. Select an active peak. Tap the palette marked [**Look**](../reports/look-27.png) below the graph. Choose one of ten themes and turn on **Individual bands**. Follow the selected band's color as you adjust gain. The solid line combines all the filters. The dashed line shows the original.
2. Tap the expand icon. Pinch around the peak, then move both fingers together to pan. Tap the zoom factor to fit the curve again. Back exits full screen. One finger still edits a band.
3. Tap **Q** and move the ruler. Each mark changes Q by 0.01. Watch the peak narrow as Q increases. Try **Undo**. Tap **Headroom** to see the modeled peak, preamp and required trim.
4. Open **History**, enter a name such as “Before vocals” and tap **Save**. Try an edit, then **History → Load**. Use **Resume** to recover an interrupted draft on the same X8, output and starting preset.
5. In **Edit**, tap **AI EQ** and enter “Clearer vocals and less bass”. In v0.28.0, check the output label and read the three gain values. Tap **Review changes**, try **Gentle** and exclude one suggestion. A goal may already be covered by your curve. Check the proposed trim. **Use in draft** accepts the selected changes. **Undo** reverses them together. See [how the local suggestions work](../android/docs/ai-recommendations.md).

| Review a suggestion | Compare by ear |
| --- | --- |
| [![Three proposed adjustments and a change to the preamp](../reports/assist-27.png)](../reports/assist-27.png) | [![Blind listening screen with A selected and the mapping hidden](../reports/blind-27.png)](../reports/blind-27.png) |
| This example includes **Softer S sounds** as a third goal. Tap its row to leave it out. Check the new preamp before accepting. | On a connected X8, listen to the same passage on A and B before voting. Even with an estimated gap of 0.00 dB, the music can sound louder on one curve. |

## Listen on the X8

The next controls can change playback. Use a familiar passage at a comfortable level. The preset browser images below show v0.25.0. From v0.27.0, reach it through **EQ Studio → Presets**. The save review further down uses a one-band v0.24.1 example.

| Browse the saved presets | Edit a copy |
| --- | --- |
| [![EQ preset name, curve and the two main actions](../reports/eq-home-25.png)](../reports/eq-home-25.png) | [![Editor with numbered bands, a fine adjustment ruler, Live, A and B and Apply on X8](../reports/eq-editor-25.png)](../reports/eq-editor-25.png) |
| In **EQ presets**, tap **Change preset** and choose a row. **Preview only** leaves the saved selection unchanged. **Cancel preview** returns to its graph. | Tap **Edit EQ** on the curve you want to copy. Check the output, draft name and **On X8** label if the original differs. The book reopens the lesson. |

1. Use **Find X8** on the same Wi-Fi or enter the address from **About → Mobile Control**. Check the input and output. Pause music before changing sources. Input switching requires its own **Apply** tap.
2. With **Live off**, make one small edit and check headroom. Keep **A** as the original. The dropdown selects your editing source.
3. If needed, review **Enable PEQ** separately. Tap **B Edited** to audition. Tap **A Original** to compare. The X8 can report the stored selection. A temporary preview still needs a listening check.
4. For hands-on tuning, turn **Live** on deliberately. A valid graph or ruler drag sends its preview when you lift your finger. A ruler tap or Undo can also preview. After editing in **More**, tap **Done** inside the panel and then **B Edited**. Turn Live off before making several changes. Turning it off alone does not restore the saved sound.
5. To leave without saving a temporary preview, use **Done → Restore & discard** when offered. An uncommitted draft can be lost when you leave.

### Listen to one filter or compare blind

**Band** lets you switch between **With band** and **Without band** while the other filters stay active. Try **Only this filter** to hear the music with just that filter and the same preamp. **Restore & close** sends the saved sound again.

In **Blind A/B**, the letters change meaning. The app randomizes which side holds the original. Replay the same passage for each and choose **A**, **B** or **No preference**. A restore request precedes the reveal. Matching uses estimated levels. One curve may still sound louder than the other. See the [blind listening guide](../GUIDE.md#blind-comparison).

### Save the edited curve

| Review the differences | Check the selection after saving |
| --- | --- |
| [![Studio to Studio 2 with gain changing from minus 2 to minus 4 dB](../reports/apply-0241.png)](../reports/apply-0241.png) | [![On X8 now reads Studio 2 and Return to original is available](../reports/applied-0241.png)](../reports/applied-0241.png) |
| **Apply on X8** restores a temporary preview before review. Check the output, preset, preamp and band changes. **Done** leaves the review without confirming. | Read **On X8**. **A Original** auditions the starting curve. **Return to original** reselects the starting preset and keeps the new row. |

- **Select on X8** reuses an exact supported match. If it is already selected, check the reported status.
- **Create & apply** creates a new preset, selects it and checks the result. The editor preserves the old presets. Check PEQ separately.
- **Save on phone** stores an AI EQ design in the [phone library](../android/docs/library.md). The opened editor copy and the X8 bank have separate lifetimes.

## If something changes

| Symptom | Next action |
| --- | --- |
| No audible difference | Check that you left practice, chose the right output and tapped Edited after typing. Check PEQ, DSP, audio processing and PCM format. DSD and PCM above 192 kHz may bypass EQ. |
| Live or Apply unavailable | Resolve the field warning, headroom or incompatible filter first. Refresh a stale connection. A fixed XLR output blocks these actions. Leave the output mode alone until you know how volume is controlled. |
| Connection drops or another controller changes the selection | Stop. Reconnect, read the output, preset list, selection and PEQ. A new preset may already exist. Restore the saved sound if prompted. Reopen the editor from the current selection. |
| No space for a new preset | Cancel. Review the [preset manager and backups](../GUIDE.md#manage-x8-presets). The editor will not choose a preset to overwrite. |
| You want the same setting after restart | Read the selected name and settings again after the X8 restarts. A previous successful readback covers only that moment. |

[Preview recovery](../android/docs/transport.md#interrupted-operations) · [EQ limits](../android/docs/transport.md#live-eq) · [Device checklist](../ROADMAP.md#honor-and-x8-regression-checks)

## Türkçe rehber

**Önce çevrimdışı dene.** Aşağıdaki görseller önceki sürümlerden. v0.27.0’dan itibaren profil seçme, düzenleme ve yapay zekâ önerileri aynı ekranda. Eski uygulamada (v0.24.1) kazanç değeri grafiğin altına yazılır. Alıştırma sırasında mikrofon kapalı kalır. X8’de veya arşivinde hiçbir ayar değişmez.

Açılış ekranında **TR** ile Türkçeye geç. **EQ rehberi**’ni aç. Bağlıysan üstteki **… → Ekipman → EQ rehberi** yolunu veya EQ düzenleyicideki kitap simgesini kullan. Kitap, açık taslağı korur ve Canlı’yı kapatır.

| 1 · Rehberi aç | Alıştırmayı başlat |
| --- | --- |
| ![Açılışta EQ rehberi](../reports/welcome-tr-0241.png) | ![Çevrimdışı alıştırma başlangıcı](../reports/tutorial-tr-0241.png) |

1. **Düzenlemeyi dene**’ye dokun. Örnek sessizdir. X8’e komut gitmez ve arşive kayıt yapılmaz.
2. Grafiğin altındaki **1** düğmesine dokun. İlk bandı **340 Hz** ve **Q 1,4** değerlerinde bırak. Grafiğin boş bir yerinde aşağı kaydırarak kazancı **−1,5 dB’den −4 dB’ye** indir. İlk hareketin yönü sabitlenir. Frekansı değiştirmek için parmağını kaldırıp yeniden sağa veya sola kaydır.

**İnce ayar için** üstteki **Kazanç** değerine dokun. Cetvelin ortasının soluna dokununca kazanç 0,1 dB azalır, sağına dokununca 0,1 dB artar. **Frekans** seçiliyken her adım 1 Hz’dir. Doğrudan değer girmek için **Ayarlar → Kazanç** alanına **−4** yazıp **Bitti**’ye dokun. Son değişikliği geri almak için **Geri al**’a, yeniden uygulamak için **Ayarlar → Yinele**’ye dokun. **Örnek düzenlemeyi göster** aynı örneği yükler.

| 2 · Bir bandı kıs | 3 · Ön kazancı ayarla |
| --- | --- |
| ![İlk bantta eksi 4 dB](../reports/practice-tr-25.png) | ![Ön kazanç için eksi 4,3 dB önerisi](../reports/headroom-tr-25.png) |

3. Alıştırma ön kazancı 0 dB’ye getirir. Diğer iki banttaki **+2,5 ve +1,8 dB** artış için **Ayarla −4,3 dB** seçeneğine dokun. Grafik, ön kazançtan önceki filtre eğrisini gösterir.
4. **B · Düzenlenen** ile **A · Orijinal** arasında geçiş yap. İlk banttaki farkı düz çizgiden takip et.
5. **Oluştur ve uygula → Orijinale dön → X8’de seç** sırasını dene. Aynı profil tekrar kullanıldığı için sayı ikide kalır. **Bitir** alıştırmayı temizler.

| 4 · A ve B’yi karşılaştır | 5 · Kopyayı seç |
| --- | --- |
| ![Düzenlenen eğri](../reports/compare-tr-0241.png) | ![Örnek profili kaydetme alıştırması](../reports/review-tr-0241.png) |

### EQ Stüdyo ile çalış

- **EQ Stüdyo → Düzenle** ekranında bir bant seç. Tam ekrana geçip iki parmağınla grafiği yakınlaştır ve kaydır. Büyütme oranına dokunarak grafiğin tamamını gör. Tek parmakla sürüklemek bandı değiştirir.
- Grafiğin altındaki [**Görünüm**](../reports/look-tr-27.png) düğmesine dokun. On temadan birini seç ve **Bant eğrileri** seçeneğini aç. **Q** cetvelinde her adım 0,01’dir. Tepe filtresinde Q’yu artırdıkça etkilenen aralık daralır. **Tepe payı** bir tahmindir.
- **Geçmiş** ekranına bir ad yazıp **Kaydet**’e dokun. Kaydını **Yükle** ile aç. Yarım kalan çalışmana aynı cihazda, aynı çıkış ve başlangıç profiliyle **Sürdür** seçeneğinden dönebilirsin.
- Düzenleyicide **YZ ile EQ**’yu aç. “Daha net vokal, daha az bas” yazıp **Değişiklikleri incele**’ye dokun. İstemediğin önerileri kaldır. **Taslakta kullan** seçtiklerini bir arada uygular. Tek dokunuşla geri alabilirsin.
- **Bant** ekranında **Bant açık** ile **Bant kapalı** arasında geçiş yap. **Yalnızca bu filtre** seçeneğinde diğer filtreler devre dışı kalır. **Geri al ve kapat** ile cihazda kayıtlı sese dön.
- **Kör A/B** her denemede orijinali rastgele A veya B’ye atar. Aynı müzik bölümünü ikisiyle de dinle. A, B veya **Fark etmez** seçeneklerinden birini seç. Uygulama kayıtlı sesi geri gönderdikten sonra hangisinin orijinal olduğunu gösterir.

**Gerçek X8’de dinlerken** önce çıkışın LYD 5 için XLR, T5 için kulaklık olduğunu doğrula. **Genel** ekranındaki eğriye dokun veya **EQ Stüdyo → Profiller → Profil değiştir** yoluyla başka bir profili incele. Bir satır seçmek cihazdaki sesi değiştirmez. **EQ düzenle** bir kopya açar. Canlı ilk açılışta kapalıdır. Açarsan grafikte veya cetvelde parmağını kaldırdığında geçerli değişiklik geçici olarak gönderilir. Ayarlarda değer girdiysen **Bitti**’ye ve ardından **B Düzenlenen** düğmesine dokun. PEQ’yu gerekirse ayrıca aç.

**X8’e uygula** ekranında değişiklikleri kontrol et. Eşleşen profil varsa onu seç. Yoksa yeni profil oluşturup seçimi doğrula. Mevcut profiller korunur. Kaydettikten sonra **A** ilk eğriyi dinletir. **Orijinale dön** ilk profili yeniden seçer. Bağlantı koparsa tekrar denemeden önce çıkışı, listeyi, seçili profili ve PEQ durumunu yenile.
