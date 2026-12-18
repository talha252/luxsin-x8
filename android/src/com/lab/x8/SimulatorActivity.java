package com.lab.x8;

/** Offline lab. Intentionally no JavaScript interface, no native controller, no HTTP operations. */
public final class SimulatorActivity extends AssetActivity {
    @Override boolean simulator() { return true; }
}
