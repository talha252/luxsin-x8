package com.lab.x8;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Keystore protects the key. Only the randomized IV and ciphertext go into app-private prefs. */
final class UpdateSecret {
    private static final String ALIAS = "x8.monitor.feed.v1";
    private static final String STORE = "AndroidKeyStore";
    private static final String CIPHER = "AES/GCM/NoPadding";

    private UpdateSecret() {}

    private static KeyStore store() throws GeneralSecurityException {
        KeyStore keys = KeyStore.getInstance(STORE);
        try { keys.load(null); }
        catch (java.io.IOException e) { throw new GeneralSecurityException("Keystore unavailable"); }
        return keys;
    }

    static String seal(String text) throws GeneralSecurityException {
        SecretKey key = (SecretKey)store().getKey(ALIAS, null);
        if (key == null) {
            KeyGenerator gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE);
            gen.init(new KeyGenParameterSpec.Builder(ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256).build());
            key = gen.generateKey();
        }
        Cipher cipher = Cipher.getInstance(CIPHER);
        cipher.init(Cipher.ENCRYPT_MODE, key);
        byte[] iv = cipher.getIV();
        if (iv.length != 12) throw new GeneralSecurityException("IV length");
        byte[] ciphertext = cipher.doFinal(text.getBytes(StandardCharsets.US_ASCII));
        byte[] block = Arrays.copyOf(iv, iv.length + ciphertext.length);
        System.arraycopy(ciphertext, 0, block, iv.length, ciphertext.length);
        return Base64.encodeToString(block, Base64.NO_WRAP);
    }

    static String open(String encoded) throws GeneralSecurityException {
        if (encoded.length() > 512) throw new GeneralSecurityException("Credential length");
        byte[] block = Base64.decode(encoded, Base64.NO_WRAP);
        if (block.length < 29) throw new GeneralSecurityException("Credential missing");
        Cipher cipher = Cipher.getInstance(CIPHER);
        cipher.init(Cipher.DECRYPT_MODE, store().getKey(ALIAS, null),
                new GCMParameterSpec(128, block, 0, 12));
        byte[] raw = cipher.doFinal(block, 12, block.length - 12);
        try { return new String(raw, StandardCharsets.US_ASCII); }
        finally { Arrays.fill(raw, (byte)0); }
    }

    static void remove() throws GeneralSecurityException { store().deleteEntry(ALIAS); }
}
