"""Exercise the production startup worker offline on a host JDK, with no Android SDK or keys."""
from pathlib import Path
import subprocess
import tempfile
import unittest


TESTS = Path(__file__).resolve().parent
SOURCE = TESTS.parent / "src/com/lab/x8"

# Only the platform surface used by Updates.java. All files and staged downloads
# are scoped to the disposable JVM working directory.
STUBS = {
    "android.content.Context": """
        public class Context {
            public static final int MODE_PRIVATE = 0;
            public final SharedPreferences prefs = new SharedPreferences();
            public final android.net.ConnectivityManager network = new android.net.ConnectivityManager();
            public Context getApplicationContext() { return this; }
            public java.io.File getFilesDir() { return new java.io.File("."); }
            public String packageName = "com.lab.x8";
            public int installedCode = 1700;
            public String getPackageName() { return packageName; }
            public SharedPreferences getSharedPreferences(String name, int mode) { return prefs; }
            public <T> T getSystemService(Class<T> type) { return type.cast(network); }
            public android.content.pm.PackageManager getPackageManager() {
                return new android.content.pm.PackageManager(installedCode);
            }
        }
    """,
    "android.content.SharedPreferences": """
        public class SharedPreferences {
            private final java.util.Map<String,Object> data = new java.util.HashMap<>();
            public boolean contains(String k) { return data.containsKey(k); }
            public String getString(String k, String d) { return (String)data.getOrDefault(k,d); }
            public long getLong(String k, long d) { return (long)data.getOrDefault(k,d); }
            public boolean getBoolean(String k, boolean d) { return (boolean)data.getOrDefault(k,d); }
            public SharedPreferences edit() { return this; }
            public SharedPreferences putString(String k, String v) { data.put(k,v); return this; }
            public SharedPreferences putLong(String k, long v) { data.put(k,v); return this; }
            public SharedPreferences putBoolean(String k, boolean v) { data.put(k,v); return this; }
            public SharedPreferences remove(String k) { data.remove(k); return this; }
            public SharedPreferences clear() { data.clear(); return this; }
            public void apply() {}
            public boolean commit() { return true; }
        }
    """,
    "android.content.pm.PackageInfo": """
        public class PackageInfo { public int versionCode = 1700; public String versionName = "0.17.0"; }
    """,
    "android.content.pm.PackageManager": """
        public class PackageManager {
            private final int code;
            public PackageManager(int code) { this.code = code; }
            public static class NameNotFoundException extends Exception {}
            public PackageInfo getPackageInfo(String name, int flags) throws NameNotFoundException {
                PackageInfo info = new PackageInfo();
                info.versionCode = code;
                info.versionName = "0." + (code / 100) + "." + (code % 100);
                return info;
            }
            public boolean canRequestPackageInstalls() { return true; }
        }
    """,
    "android.net.ConnectivityManager": """
        public class ConnectivityManager {
            public boolean metered = true;
            public boolean isActiveNetworkMetered() { return metered; }
            public Object getActiveNetwork() { return this; }
            public NetworkCapabilities getNetworkCapabilities(Object n) { return new NetworkCapabilities(); }
        }
    """,
    "android.net.NetworkCapabilities": """
        public class NetworkCapabilities {
            public static final int NET_CAPABILITY_VALIDATED = 1, NET_CAPABILITY_NOT_METERED = 2;
            public boolean hasCapability(int id) { return true; }
        }
    """,
    "android.system.ErrnoException": "public class ErrnoException extends Exception {}",
    "android.system.Os": """
        public class Os {
            public static void rename(String from, String to) throws ErrnoException {
                if (!new java.io.File(from).renameTo(new java.io.File(to))) throw new ErrnoException();
            }
        }
    """,
}


class StartupTest(unittest.TestCase):
    def test_worker(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            sources = [SOURCE / name for name in ("Json.java", "ReleaseFeed.java", "Updates.java")]
            sources.append(TESTS / "startup/UpdateStartupTest.java")
            for qualified, body in STUBS.items():
                package, name = qualified.rsplit(".", 1)
                path = root / (name + ".java")
                path.write_text(f"package {package};\n{body}", encoding="utf-8")
                sources.append(path)
            subprocess.run(["java", "-m", "jdk.compiler/com.sun.tools.javac.Main",
                            "-encoding", "UTF-8", "-d", root, *sources],
                           cwd=root, check=True, timeout=30)
            subprocess.run(["java", "-cp", root, "com.lab.x8.UpdateStartupTest"],
                           cwd=root, check=True, timeout=15)


if __name__ == "__main__":
    unittest.main()
