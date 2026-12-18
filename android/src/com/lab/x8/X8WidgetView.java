package com.lab.x8;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.graphics.SweepGradient;
import android.graphics.Typeface;
import android.view.View;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Launcher taps are separate hit targets. Only the foreground dial accepts turns. */
final class X8WidgetView {
    private static final int GOLD = 0xFFF6C577, MINT = 0xFF8BE7CC, SILVER = 0xFFC4C9CD,
            MUTED = 0xFF818990, WHITE = 0xFFF2F3F2;
    private static final String[] INPUTS = {"USB", "USB-C", "Coax", "Opt", "BT", "I²S"};
    private static final String[] SOURCES = {"usb", "usb", "coax", "optical", "bluetooth", "chip"};
    private static final String[] OUTPUTS = {"XLR", "RCA", "HP", "X+R"};

    private final Context context;
    private final int widgetId;
    private final WidgetState state;
    private final RemoteViews views;
    private final float density;
    private final boolean fresh, pair, busy;

    private X8WidgetView(Context context, int id, WidgetState state) {
        this.context = context;
        this.widgetId = id;
        this.state = state;
        views = new RemoteViews(context.getPackageName(), R.layout.x8_widget);
        density = context.getResources().getDisplayMetrics().density;
        fresh = "ready".equals(state.status) || "changed".equals(state.status);
        pair = "unpaired".equals(state.status);
        busy = "busy".equals(state.status);
    }

    static RemoteViews render(Context context, int id, WidgetState state) {
        X8WidgetView widget = new X8WidgetView(context, id, state);
        widget.header();
        widget.dial();
        widget.toggle(R.id.widget_peq, R.id.widget_peq_icon, R.id.widget_peq_label,
                "peqEnable", "PEQ", t(state, "Parametric EQ", "Parametrik EQ"));
        widget.toggle(R.id.widget_tone, R.id.widget_tone_icon, R.id.widget_tone_label,
                "color_enable", t(state, "Tone", "Ton"), t(state, "Tone", "Ton"));
        widget.toggle(R.id.widget_loud, R.id.widget_loud_icon, R.id.widget_loud_label,
                "loudness_enable", "Loud", "Loudness");
        widget.toggle(R.id.widget_width, R.id.widget_width_icon, R.id.widget_width_label,
                "width_enable", t(state, "Width", "Geniş"), t(state, "Stereo width", "Stereo genişlik"));
        widget.toggle(R.id.widget_cross, R.id.widget_cross_icon, R.id.widget_cross_label,
                "crossfeed_enable", "Cross", "Crossfeed");
        widget.toggle(R.id.widget_effect, R.id.widget_effect_icon, R.id.widget_effect_label,
                "effect_enable", t(state, "Effect", "Efekt"), t(state, "Effect", "Efekt"));
        return widget.views;
    }

    private static String t(WidgetState state, String en, String tr) { return state.tr ? tr : en; }

    private String status() {
        switch (state.status) {
            case "ready": return new SimpleDateFormat("HH:mm", Locale.ROOT).format(new Date(state.updatedAt));
            case "busy": return t(state, "Checking", "Kontrol");
            case "unpaired": return t(state, "Pair X8", "Eşleştir");
            case "locked": return t(state, "Locked", "Kilitli");
            case "preview": return t(state, "Preview", "Önizleme");
            case "changed": return t(state, "Changed", "Değişti");
            case "offline": return t(state, "Offline", "Çevrimdışı");
            case "unconfirmed": return t(state, "Recheck", "Doğrula");
            default: return t(state, "Refresh", "Yenile");
        }
    }

    private void tap(int id, String action, String description) {
        views.setContentDescription(id, description);
        views.setOnClickPendingIntent(id,
                action == null ? null : X8WidgetProvider.tap(context, widgetId, state, action));
    }

    private String route(int icon, int text, String[] names, int index, String symbol, int color) {
        boolean known = index >= 0 && index < names.length;
        views.setViewVisibility(icon, known ? View.VISIBLE : View.GONE);
        views.setViewVisibility(text, known ? View.VISIBLE : View.GONE);
        if (!known) return "";
        views.setImageViewBitmap(icon, glyph(symbol, fresh ? color : MUTED));
        views.setTextViewText(text, names[index]);
        return names[index];
    }

    private void header() {
        int input = state.value("input"), output = state.value("output");
        String source = route(R.id.widget_source_icon, R.id.widget_source, INPUTS, input,
                input >= 0 && input < SOURCES.length ? SOURCES[input] : "", GOLD);
        String dest = route(R.id.widget_output_icon, R.id.widget_output, OUTPUTS, output,
                output == 2 ? "phones" : "speaker", MINT);
        tap(R.id.widget_open, "open", t(state, "Open X8 Monitor", "X8 Monitor’ü aç") + "  " + source + "  " + dest);
        String status = status();
        views.setTextViewText(R.id.widget_status, status);
        views.setTextColor(R.id.widget_status, "ready".equals(state.status) ? SILVER : GOLD);
        views.setImageViewBitmap(R.id.widget_reload, glyph(pair ? "open" : "refresh", busy ? MUTED : GOLD));
        tap(R.id.widget_refresh, pair ? "open" : busy ? null : "refresh", pair ? status :
                t(state, "Refresh X8", "X8’i yenile") + "  " + status);
    }

    private void toggle(int button, int icon, int label, String key, String shortName, String name) {
        boolean allowed = state.can(key);
        boolean on = allowed && state.value(key) == 1;
        int color = !allowed ? MUTED : on ? MINT : SILVER;
        views.setInt(button, "setBackgroundResource", !allowed ? R.drawable.x8_widget_inactive :
                on ? R.drawable.x8_widget_on : R.drawable.x8_widget_off);
        views.setImageViewBitmap(icon, glyph(key, color));
        views.setTextViewText(label, shortName);
        views.setTextColor(label, color);
        String mode = !allowed ? t(state, "Unavailable", "Kullanılamıyor") :
                on ? t(state, "On", "Açık") : t(state, "Off", "Kapalı");
        tap(button, command(key), name + "  " + mode);
    }

    private String command(String key) {
        return state.can(key) ? key : pair ? "open" : busy ? null : "refresh";
    }

    private void dial() {
        DialReading reading = DialReading.of(state, context.getSharedPreferences("local", Context.MODE_PRIVATE)
                .getString("listeningProfile", ""), X8WidgetProvider.volumeLocked(context));
        views.setImageViewBitmap(R.id.widget_dial, knob(reading));
        tap(R.id.widget_dial, pair ? "open" : "dial", pair ? reading.caption :
                t(state, "Open dial", "Ses düğmesini aç") + "  " + reading.heading + "  "
                        + reading.number + (reading.showDb ? " dB" : "") + "  " + reading.caption);
    }

    // Keep graphics comfortably below the launcher bitmap quota even at high DPI.
    private Bitmap knob(DialReading reading) {
        // The arc is open below the knob, so its canvas can be shorter than
        // its width. FitCenter scales the whole instrument without distortion.
        int side = Math.min(512, Math.round(256 * density));
        Bitmap bitmap = Bitmap.createBitmap(side, Math.round(side * 238f / 256), Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bitmap);
        float scale = bitmap.getWidth() / 256f;
        c.scale(scale, scale);
        c.translate(128, 128);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setShader(new RadialGradient(0, 6, 116, new int[]{0xCC000000,0x99000000,0},
                new float[]{0,.78f,1}, Shader.TileMode.CLAMP));
        c.drawCircle(0, 6, 116, p);
        p.setShader(null);
        float fraction = reading.value < 0 ? -1 : (float) DialReading.fraction(reading.value);
        int bars = Math.round(fraction * 80);
        for (int i = 0; i < 80; i++) {
            boolean major = i % 10 == 0 || i == 79;
            c.save();
            c.rotate(-135 + i * 270f / 79);
            p.setStrokeWidth(major ? 3.4f : 2.7f);
            p.setColor(i < bars ? GOLD : 0xFF495054);
            c.drawLine(0, -123, 0, major ? -108 : -112, p);
            c.restore();
        }
        p.setColor(0xFF080C0F);
        c.drawCircle(0, 0, 104, p);
        p.setShader(new SweepGradient(0, 0, new int[]{
                0xFF4D5156,0xFF979286,0xFF4A4D51,0xFF1C1E21,0xFF424548,0xFFADA99E,
                0xFF656A6F,0xFF32363B,0xFF575B60,0xFF898B88,0xFF4D5156}, null));
        c.drawCircle(0, 0, 101, p);
        p.setShader(null);
        p.setColor(0xB0181B1E);
        p.setStrokeWidth(1.35f);
        for (int i = 0; i < 152; i++) {
            c.drawLine(0, -99, 0, -91, p);
            c.rotate(360f / 152);
        }
        p.setColor(0xFF131619);
        c.drawCircle(0, 0, 90, p);
        p.setShader(new LinearGradient(0, -88, 0, 88, 0xFF363B40, 0xFF181B1F, Shader.TileMode.CLAMP));
        c.drawCircle(0, 0, 87, p);
        p.setShader(null);
        if (fraction >= 0) {
            c.save();
            c.rotate(fraction * 270 - 135);
            p.setColor(0x9908090A);
            p.setStrokeWidth(9);
            c.drawLine(0, -99, 0, -80, p);
            p.setColor(GOLD);
            p.setStrokeWidth(5);
            c.drawLine(0, -100, 0, -80, p);
            c.restore();
        }
        p.setTextAlign(Paint.Align.CENTER);
        p.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        p.setColor(fresh ? GOLD : SILVER);
        p.setLetterSpacing(.1f);
        fit(p, reading.heading, 14, 134);
        c.drawText(reading.heading, 0, -36, p);

        // Center the whole reading, including its smaller dB suffix. Half steps
        // and translated status text must fit inside the circular dial.
        final float gap = 5;
        p.setLetterSpacing(0);
        p.setTextSize(19);
        float suffix = reading.showDb ? gap + p.measureText("dB") : 0;
        p.setLetterSpacing(-.025f);
        fit(p, reading.number, 56, 154 - suffix);
        float baseline = p.getTextSize() * .36f;
        float width = p.measureText(reading.number);
        p.setColor(WHITE);
        c.drawText(reading.number, -suffix / 2, baseline, p);
        p.setLetterSpacing(0);
        if (reading.showDb) {
            p.setTextSize(19);
            c.drawText("dB", (width + gap) / 2, baseline, p);
        }
        fit(p, reading.caption, 16, 132);
        p.setColor(fresh && reading.caption.startsWith("≈") ? MINT : SILVER);
        c.drawText(reading.caption, 0, 48, p);
        return bitmap;
    }

    private static void fit(Paint paint, String text, float size, float available) {
        paint.setTextSize(size);
        float width = paint.measureText(text);
        if (width > available) paint.setTextSize(size * available / width);
    }

    private static void stroke(Canvas c, Paint paint, float... points) {
        Path path = new Path();
        path.moveTo(points[0], points[1]);
        for (int i = 2; i < points.length; i += 2) path.lineTo(points[i], points[i + 1]);
        c.drawPath(path, paint);
    }

    private Bitmap glyph(String name, int color) {
        int side = Math.min(78, Math.round(26 * density));
        Bitmap bitmap = Bitmap.createBitmap(side, side, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bitmap);
        float scale = bitmap.getWidth() / 24f;
        c.scale(scale, scale);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setStrokeWidth(1.75f);
        p.setStyle(Paint.Style.STROKE);
        p.setColor(color);
        switch (name) {
            case "peqEnable":
                Path peak = new Path();
                peak.moveTo(2, 17);
                peak.cubicTo(9, 17, 8, 6, 12, 6);
                peak.cubicTo(16, 6, 15, 17, 22, 17);
                c.drawPath(peak, p);
                p.setStyle(Paint.Style.FILL);
                c.drawCircle(12, 6, 2, p);
                break;
            case "color_enable":
                for (int i = 0; i < 3; i++) {
                    int x = 5 + 7 * i, y = i == 1 ? 15 : 9;
                    c.drawLine(x, 4, x, y - 2, p);
                    c.drawCircle(x, y, 2.2f, p);
                    c.drawLine(x, y + 2, x, 20, p);
                }
                break;
            case "loudness_enable":
                stroke(c, p, 3, 9, 7, 9, 11, 5, 11, 19, 7, 15, 3, 15, 3, 9);
                c.drawArc(7, 7, 17, 17, -40, 80, false, p);
                c.drawArc(3, 3, 21, 21, -42, 84, false, p);
                break;
            case "width_enable":
                stroke(c, p, 7, 8, 3, 12, 7, 16);
                stroke(c, p, 17, 8, 21, 12, 17, 16);
                c.drawLine(3, 12, 21, 12, p);
                c.drawLine(12, 5, 12, 8, p);
                c.drawLine(12, 16, 12, 19, p);
                break;
            case "crossfeed_enable":
                stroke(c, p, 3, 6, 7, 6, 17, 18, 21, 18);
                stroke(c, p, 3, 18, 7, 18, 10, 14.5f);
                stroke(c, p, 14, 9.5f, 17, 6, 21, 6);
                stroke(c, p, 18, 3, 21, 6, 18, 9);
                stroke(c, p, 18, 15, 21, 18, 18, 21);
                break;
            case "effect_enable":
                stroke(c, p, 10, 4, 12.4f, 10.6f, 19, 13, 12.4f, 15.4f, 10, 22,
                        7.6f, 15.4f, 1, 13, 7.6f, 10.6f, 10, 4);
                c.drawLine(19, 2, 19, 8, p);
                c.drawLine(16, 5, 22, 5, p);
                break;
            case "usb":
                stroke(c, p, 9, 5, 12, 2, 15, 5);
                stroke(c, p, 12, 3, 12, 19);
                stroke(c, p, 12, 16, 6, 12, 6, 9);
                stroke(c, p, 12, 13, 18, 10, 18, 7);
                c.drawCircle(12, 20, 2, p);
                c.drawCircle(6, 8, 1, p);
                c.drawRect(17, 6, 19, 8, p);
                break;
            case "coax":
                c.drawCircle(12, 12, 9, p);
                c.drawCircle(12, 12, 4, p);
                break;
            case "optical":
                stroke(c, p, 4, 10, 12, 18, 20, 10);
                stroke(c, p, 4, 4, 12, 12, 20, 4);
                c.drawLine(12, 18, 12, 22, p);
                break;
            case "bluetooth":
                stroke(c, p, 5, 6, 18, 17, 12, 22, 12, 2, 18, 7, 5, 18);
                break;
            case "chip":
                c.drawRoundRect(5, 5, 19, 19, 2, 2, p);
                for (int i = 0; i < 4; i++) {
                    c.drawLine(9, 2, 9, 5, p);
                    c.drawLine(15, 2, 15, 5, p);
                    c.rotate(90, 12, 12);
                }
                break;
            case "speaker":
                c.drawRoundRect(5, 2, 19, 22, 3, 3, p);
                c.drawCircle(12, 14.5f, 4, p);
                c.drawCircle(12, 6, 1, p);
                break;
            case "phones":
                c.drawArc(3, 3, 21, 21, 180, 180, false, p);
                c.drawRoundRect(3, 12, 8, 21, 2, 2, p);
                c.drawRoundRect(16, 12, 21, 21, 2, 2, p);
                break;
            case "refresh":
                c.drawArc(3, 3, 21, 21, -40, 280, false, p);
                stroke(c, p, 14, 7, 20, 7, 20, 1);
                break;
            case "open":
                stroke(c, p, 9, 5, 16, 12, 9, 19);
                break;
            default: throw new IllegalArgumentException("Unknown widget symbol");
        }
        return bitmap;
    }
}
