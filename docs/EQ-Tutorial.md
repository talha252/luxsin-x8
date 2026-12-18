# X8 Monitor · Your first EQ edit

[Practice in English](#practice-offline) · [Türkçe rehber](#türkçe-rehber) · [Listen on the X8](#listen-on-the-x8) · [Recover](#if-something-changes) · [App guide](../GUIDE.md)

**Try one change at a time.** Imagine that a familiar voice sounds boxy. Use the example below to learn what a cut around 340 Hz looks like. Your room, speakers and headphones may need a different change.

The screenshots use the v0.24.1 app interface with simulated readings. Tap any picture to enlarge it. The five practice steps have no audio, use no microphone and make no changes to the X8 or your library.

## Practice offline

Choose **EQ tutorial** on the welcome screen. Already connected? Open the top **… → Soundware → EQ tutorial** or tap the book in the EQ editor. Opening the book keeps the current draft and turns Live off. If it is disabled, finish the current operation or restore the preview first.

| 1 · Open the book beside AI EQ | Start the Studio exercise |
| --- | --- |
| [![Welcome screen with the green book next to AI EQ](../reports/welcome-0241.png)](../reports/welcome-0241.png) | [![Introduction showing a cut at 340 Hz](../reports/tutorial-0241.png)](../reports/tutorial-0241.png) |
| Choose **TR** for Turkish. No connection is needed. | Tap **Try the editor**. The dashed line shows the original. |

### 2 · Change a single band

Use **1 · Peak**. Keep frequency at **340 Hz** and Q at **1.4**. Change Gain from **−1.5 to −4 dB**. Drag the point down or type the value. If you move it sideways, enter 340 again. **Show me the edit** loads this example.

| 2 · Find the dip in the gold line | 3 · Lower the preamp |
| --- | --- |
| [![Band 1 set to 340 Hz, minus 4 dB and Q 1.4](../reports/practice-0241.png)](../reports/practice-0241.png) | [![Preamp at zero with a suggested trim of minus 4.3 dB](../reports/headroom-0241.png)](../reports/headroom-0241.png) |
| Try **Undo**, then **Redo**. Bypass turns just the selected band off and on. | The exercise sets preamp to 0 dB. Tap **Set to −4.3 dB**, then **Next**. |

**What the controls mean**

| Control | What to watch |
| --- | --- |
| Frequency | Left moves toward bass, right toward treble. A peak changes the region around its center. |
| Gain | Up boosts. Down cuts. The edit above takes another 2.5 dB off the first filter. |
| Q | On a peak, higher Q narrows the change. Lower Q spreads it over more frequencies. |
| Shelf | A low shelf shapes frequencies below its transition. A high shelf shapes frequencies above it. |
| Preamp | Moves the overall level. The graph shows filter shape before preamp. The headroom line includes the trim. |

### 3 · Why does a cut still need headroom?

The example also boosts 90 Hz by **2.5 dB** and 2.1 kHz by **1.8 dB**. The app reserves their sum, **4.3 dB**, even though they peak in different places. This conservative check explains why the suggested trim can exceed the highest point on the graph. It cannot measure actual clipping or listening level. If the required reduction exceeds 15 dB, reduce the boosts. [All field limits](../GUIDE.md#change-one-band)

### 4 and 5 · Compare, keep a copy and switch back

| 4 · Compare the shapes | 5 · Rehearse saving |
| --- | --- |
| [![B selected and the edited dip highlighted](../reports/compare-0241.png)](../reports/compare-0241.png) | [![Practice-only action for creating a new preset](../reports/review-0241.png)](../reports/review-0241.png) |
| Tap **B · Edited**, then **A · Original**. The solid line follows the selected version. | Tap **Create & apply**, **Return to original**, then **Select on X8**. The simulated count stays at two. |

**Finish** or **Close** clears the example. You can repeat the exercise whenever you like.

## Listen on the X8

The next controls can change playback. Use a familiar passage at a comfortable level. The example screens here show a separate one-band preset at **500 Hz**.

| Overview | EQ editor |
| --- | --- |
| [![Overview with input and XLR output, Edit EQ and large volume dial](../reports/overview-0241.png)](../reports/overview-0241.png) | [![Editor book icon, Live off, A and B and Apply on X8](../reports/editor-0241.png)](../reports/editor-0241.png) |
| Check **XLR → LYD 5** or **Headphones → T5**. Tap the curve or **Edit EQ**. The preset name opens the browser. | Check **On X8** before choosing what to edit. The book in the top bar reopens the tutorial. |

1. Use **Find X8** on the same Wi-Fi or enter the address from **About → Mobile Control**. Check the input and output. Pause music before changing sources. Input switching requires its own **Apply** tap.
2. With **Live off**, make one small edit and check headroom. Keep **A** as the original. The dropdown selects your editing source.
3. If needed, review **Enable PEQ** separately. Tap **B Edited** to audition. Tap **A Original** to compare. The X8 can report the stored selection. A temporary preview still needs a listening check.
4. For hands-on tuning, turn **Live** on deliberately. A valid drag sends its preview when you lift your finger. After typing, tap **Edited**. Turn Live off before making several changes. Turning it off alone does not restore the saved sound.
5. To leave without saving a temporary preview, use **Done → Restore & discard** when offered. An uncommitted draft can be lost when you leave.

### Save only when you prefer B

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

**Önce çevrimdışı dene.** Açılış ekranında **TR** ile Türkçeye geç. **EQ rehberi**’ni aç. Bağlıysan üstteki **… → Ekipman → EQ rehberi** yolunu veya EQ düzenleyicideki kitap simgesini kullan. Kitap, açık taslağı korur ve Canlı’yı kapatır.

| 1 · Rehberi aç | Alıştırmayı başlat |
| --- | --- |
| ![Açılışta EQ rehberi](../reports/welcome-tr-0241.png) | ![Çevrimdışı alıştırma başlangıcı](../reports/tutorial-tr-0241.png) |

1. **Düzenlemeyi dene**’ye dokun. Örnek sessizdir. X8’e komut gitmez ve arşive kayıt yapılmaz.
2. İlk bandı **340 Hz** ve **Q 1,4** değerlerinde bırak. Kazancı **−1,5 dB’den −4 dB’ye** indir. Noktayı aşağı sürükle veya değeri yaz. **Örnek düzenlemeyi göster** aynı işlemi yapar. Q arttıkça tepe filtresinin etkilediği aralık daralır.

| 2 · Bir bandı kıs | 3 · Ön kazancı ayarla |
| --- | --- |
| ![İlk bantta eksi 4 dB](../reports/practice-tr-0241.png) | ![Ön kazanç için eksi 4,3 dB önerisi](../reports/headroom-tr-0241.png) |

3. Alıştırma ön kazancı 0 dB’ye getirir. Diğer iki banttaki **+2,5 ve +1,8 dB** artış için **Ayarla · −4,3 dB** seçeneğine dokun. Grafik, ön kazançtan önceki filtre eğrisini gösterir.
4. **B · Düzenlenen** ile **A · Orijinal** arasında geçiş yap. İlk banttaki farkı düz çizgiden takip et.
5. **Oluştur ve uygula → Orijinale dön → X8’de seç** sırasını dene. Aynı profil tekrar kullanıldığı için sayı ikide kalır. **Bitir** alıştırmayı temizler.

| 4 · A ve B’yi karşılaştır | 5 · Kopyayı seç |
| --- | --- |
| ![Düzenlenen eğri](../reports/compare-tr-0241.png) | ![Örnek profili kaydetme alıştırması](../reports/review-tr-0241.png) |

**Gerçek X8’de dinlerken** önce çıkışın LYD 5 için XLR, T5 için kulaklık olduğunu doğrula. Genel bakıştaki eğriye dokun. Canlı ilk açılışta kapalıdır. Açarsan noktayı bıraktığında geçerli değişiklik geçici olarak gönderilir. Değeri yazdıysan **Düzenlenen**’e dokun. PEQ’yu gerekirse ayrıca aç.

**X8’e uygula** ekranında değişiklikleri kontrol et. Eşleşen profil varsa onu seç. Yoksa yeni profil oluşturup seçimi doğrula. Mevcut profiller korunur. Kaydettikten sonra **A** ilk eğriyi dinletir. **Orijinale dön** ilk profili yeniden seçer. Bağlantı koparsa tekrar denemeden önce çıkışı, listeyi, seçili profili ve PEQ durumunu yenile.
