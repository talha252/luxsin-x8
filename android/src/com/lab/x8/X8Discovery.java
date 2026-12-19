package com.lab.x8;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import com.lab.x8.X8DiscoveryRules.Route;

import java.io.IOException;
import java.net.DatagramPacket;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.MulticastSocket;
import java.net.NetworkInterface;
import java.net.Proxy;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;

/** Foreground-only local discovery. All ownership and callbacks live on the main thread. */
final class X8Discovery {
    interface Listener {
        void candidate(String privateIp);
        void finished(String code);
    }

    private static final int WINDOW_MS = 4000;
    private static final byte[] SEARCH = ("M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\n"
            + "MAN: \"ssdp:discover\"\r\nMX: 2\r\nST: upnp:rootdevice\r\n\r\n")
            .getBytes(StandardCharsets.US_ASCII);
    private final Context app;
    private final Handler main = new Handler(Looper.getMainLooper());
    private Search current;

    X8Discovery(Context context) {
        app = context.getApplicationContext();
    }

    // Discovery, the widget and automatic connections are local only.
    static Network active(Context context) {
        Route<Network> route = route(context, false);
        return route == null ? null : route.network;
    }

    @SuppressWarnings("deprecation") // The fallback needs a snapshot of all local links.
    static Route<Network> route(Context context, boolean manual) {
        try {
            ConnectivityManager cm = context.getSystemService(ConnectivityManager.class);
            return X8DiscoveryRules.route(cm.getActiveNetwork(), n -> kind(cm.getNetworkCapabilities(n)),
                    () -> Arrays.asList(cm.getAllNetworks()), manual);
        } catch (RuntimeException unavailable) {
            return null;
        }
    }

    static boolean current(Context context, Route<Network> route) {
        return route != null && route.same(route(context, route.vpn));
    }

    static X8Client client(Context context, Route<Network> route, String host, String kind) {
        return new X8Client(host, kind, url -> {
            if (!current(context, route)) throw new IOException();
            return (HttpURLConnection) route.network.openConnection(url, Proxy.NO_PROXY);
        });
    }

    private static int kind(NetworkCapabilities caps) {
        if (caps == null) return X8DiscoveryRules.UNKNOWN;
        if (caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) return X8DiscoveryRules.VPN;
        if (!caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_VPN)) return X8DiscoveryRules.UNKNOWN;
        if (caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) return X8DiscoveryRules.MOBILE;
        return caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                || caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
                ? X8DiscoveryRules.LOCAL : X8DiscoveryRules.OTHER;
    }

    private LinkAddress address(Network network) {
        if (network == null || !network.equals(active(app))) return null;
        try {
            LinkProperties links = app.getSystemService(ConnectivityManager.class).getLinkProperties(network);
            if (links != null) for (LinkAddress link : links.getLinkAddresses()) {
                if (link.getAddress() instanceof Inet4Address && link.getPrefixLength() > 0
                        && link.getPrefixLength() <= 30 && X8Client.privateIp(link.getAddress().getHostAddress()))
                    return link;
            }
        } catch (RuntimeException unavailable) { /* network disappeared */ }
        return null;
    }

    void start(Listener listener) {
        stop();
        Network network = active(app);
        LinkAddress local = address(network);
        if (local == null) {
            listener.finished("network");
            return;
        }
        current = new Search(network, local, listener);
        current.begin();
    }

    void stop() {
        Search old = current;
        current = null;
        if (old != null) old.cancel();
    }

    private final class Search implements NsdManager.DiscoveryListener {
        final Network network;
        final LinkAddress local;
        final Listener listener;
        final X8DiscoveryRules hints;
        final long deadline = SystemClock.elapsedRealtime() + WINDOW_MS;
        final Set<String> names = new HashSet<>();
        final ArrayDeque<NsdServiceInfo> queue = new ArrayDeque<>();
        final Runnable timeout = this::finish;
        NsdManager nsd;
        NsdManager.ResolveListener resolving;
        WifiManager.MulticastLock lock;
        volatile MulticastSocket socket;
        volatile boolean stopped;

        Search(Network network, LinkAddress local, Listener listener) {
            this.network = network;
            this.local = local;
            this.listener = listener;
            hints = new X8DiscoveryRules(local.getAddress(), local.getPrefixLength());
        }

        void begin() {
            main.postDelayed(timeout, WINDOW_MS);
            // The pre-33 discovery overload cannot be scoped to one Android
            // Network. Those releases still get both bound, unicast-reply probes.
            if (Build.VERSION.SDK_INT >= 33) {
                try {
                    if (Build.VERSION.SDK_INT == 33) {
                        NetworkCapabilities caps = app.getSystemService(ConnectivityManager.class)
                                .getNetworkCapabilities(network);
                        if (caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
                            lock = app.getSystemService(WifiManager.class).createMulticastLock("X8:find");
                            lock.acquire();
                        }
                    }
                    nsd = app.getSystemService(NsdManager.class);
                    nsd.discoverServices("_http._tcp.", NsdManager.PROTOCOL_DNS_SD, network, main::post, this);
                } catch (RuntimeException unavailable) {
                    nsd = null;
                    unlock();
                }
            }
            new Thread(this::listen, "X8 local discovery").start();
        }

        void offer(InetAddress ip) {
            if (current != this || SystemClock.elapsedRealtime() >= deadline) return;
            String host = hints.offer(ip);
            if (host == null) return;
            if (!local.equals(address(network))) {
                finish();
                return;
            }
            listener.candidate(host);
        }

        void finish() {
            if (current != this) return;
            boolean sameLink = local.equals(address(network));
            stop();
            listener.finished(sameLink ? "" : "network");
        }

        private void unlock() {
            try {
                if (lock != null && lock.isHeld()) lock.release();
            } catch (RuntimeException ignored) { /* lock already released */ }
            lock = null;
        }

        void cancel() {
            stopped = true;
            main.removeCallbacks(timeout);
            MulticastSocket udp = socket;
            if (udp != null) udp.close(); // Unblock receive immediately.
            if (nsd != null) {
                if (Build.VERSION.SDK_INT >= 34 && resolving != null) {
                    try { nsd.stopServiceResolution(resolving); } catch (RuntimeException ignored) {}
                }
                try { nsd.stopServiceDiscovery(this); } catch (RuntimeException ignored) {}
            }
            unlock();
        }

        @Override public void onDiscoveryStarted(String type) {}
        @Override public void onDiscoveryStopped(String type) {}
        @Override public void onStopDiscoveryFailed(String type, int code) {}
        @Override public void onServiceLost(NsdServiceInfo service) {}
        @Override public void onStartDiscoveryFailed(String type, int code) {
            nsd = null;
            unlock();
        }

        @Override public void onServiceFound(NsdServiceInfo service) {
            if (current != this || names.size() >= X8DiscoveryRules.MAX_HINTS
                    || !X8DiscoveryRules.named(service.getServiceName())
                    || !names.add(service.getServiceName())) return;
            queue.add(service);
            next();
        }

        @SuppressWarnings("deprecation")
        private void next() {
            if (current != this || nsd == null || resolving != null || queue.isEmpty()) return;
            NsdServiceInfo service = queue.remove();
            resolving = new NsdManager.ResolveListener() {
                @Override public void onResolveFailed(NsdServiceInfo info, int code) {
                    if (resolving != this) return;
                    resolving = null;
                    next();
                }
                @Override public void onServiceResolved(NsdServiceInfo info) {
                    if (current != Search.this || resolving != this) return;
                    if (info.getPort() == 80 && network.equals(info.getNetwork())
                            && X8DiscoveryRules.named(info.getServiceName())) {
                        if (Build.VERSION.SDK_INT >= 34) {
                            for (InetAddress ip : info.getHostAddresses()) offer(ip);
                        } else offer(info.getHost());
                    }
                    resolving = null;
                    next();
                }
            };
            try {
                nsd.resolveService(service, main::post, resolving);
            } catch (RuntimeException unsupported) {
                resolving = null;
                next();
            }
        }

        // The socket never joins a group. Both fixed queries return answers
        // to our ephemeral source port. Bound work even on a noisy network.
        private void listen() {
            try (MulticastSocket udp = new MulticastSocket(null)) {
                socket = udp;
                if (stopped || SystemClock.elapsedRealtime() >= deadline) return;
                network.bindSocket(udp);
                udp.bind(new InetSocketAddress(local.getAddress(), 0));
                NetworkInterface nic = NetworkInterface.getByInetAddress(local.getAddress());
                if (nic == null || !local.equals(address(network))) return;
                udp.setNetworkInterface(nic);
                int id = ThreadLocalRandom.current().nextInt(1, 65536);
                send(udp, new byte[]{(byte)239, (byte)255, (byte)255, (byte)250}, 1900, 1, SEARCH);
                send(udp, new byte[]{(byte)224, 0, 0, (byte)251}, 5353, 255, X8DiscoveryRules.question(id));
                byte[] bytes = new byte[X8DiscoveryRules.MAX_PACKET + 1];
                for (int i = 0; i < 96 && !stopped; i++) {
                    long remaining = deadline - SystemClock.elapsedRealtime();
                    if (remaining <= 0) return;
                    udp.setSoTimeout((int) remaining);
                    DatagramPacket answer = new DatagramPacket(bytes, bytes.length);
                    udp.receive(answer);
                    InetAddress sender = answer.getAddress();
                    if (answer.getPort() == 5353
                            ? X8DiscoveryRules.mdns(bytes, answer.getLength(), id, sender)
                            : X8DiscoveryRules.ssdp(bytes, answer.getLength())) {
                        main.post(() -> offer(sender));
                    }
                }
            } catch (SocketTimeoutException done) {
                // Main thread owns the deadline and final result, including NSD.
            } catch (IOException | RuntimeException unavailable) {
                // A network policy or cancellation may close the socket.
            } finally {
                socket = null;
            }
        }

        private void send(MulticastSocket udp, byte[] group, int port, int ttl, byte[] data) {
            if (stopped || SystemClock.elapsedRealtime() >= deadline) return;
            try {
                udp.setTimeToLive(ttl);
                udp.send(new DatagramPacket(data, data.length, InetAddress.getByAddress(group), port));
            } catch (IOException | RuntimeException ignored) { /* Other discovery paths remain available. */ }
        }
    }
}
