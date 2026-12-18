package com.lab.x8;

import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

/** Offline lab. Intentionally no JavaScript interface, no native controller, no HTTP operations. */
public final class SimulatorActivity extends AssetActivity {
    @Override boolean simulator() { return true; }

    // Only the language bit crosses from Monitor. The byte-identical standalone
    // lab keeps its isolated storage, simulated panel and recovery module.
    @Override void loaded() {
        if (!LibraryBridge.turkish()) return;
        try (InputStreamReader input = new InputStreamReader(
                getAssets().open("lab-tr.js"), StandardCharsets.UTF_8)) {
            char[] chars = new char[4096];
            StringBuilder script = new StringBuilder();
            for (int n; (n = input.read(chars)) != -1;) script.append(chars, 0, n);
            page.evaluateJavascript(script.toString(), null);
        } catch (IOException unavailable) {
            // The bundled English interface remains available.
        }
    }
}
