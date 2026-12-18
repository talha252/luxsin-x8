package com.lab.x8;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Strict JSON subset for the bounded X8 wire format, shared by Android and JDK fixtures.
 * In particular, reject duplicate keys, deeply nested input, invalid UTF-16 and nonfinite numbers.
 */
final class Json {
    private final String s;
    private int pos, nodes;
    private Json(String s) { this.s = s; }

    static Object parse(String s) {
        Json p = new Json(s);
        Object root = p.value(0);
        p.space();
        if (p.pos != s.length()) throw new IllegalArgumentException();
        return root;
    }

    private boolean take(char ch) {
        if (pos == s.length() || s.charAt(pos) != ch) return false;
        ++pos;
        return true;
    }

    private void space() {
        while (pos < s.length() && " \r\n\t".indexOf(s.charAt(pos)) >= 0) ++pos;
    }

    private Object value(int depth) {
        if (++nodes > 100000 || depth > 24) throw new IllegalArgumentException();
        space();
        if (pos >= s.length()) throw new IllegalArgumentException();
        if (take('{')) {
            Map<String,Object> result = new LinkedHashMap<>();
            space();
            if (take('}')) return result;
            do {
                space();
                String key = string();
                space();
                if (key.length() > 256 || result.containsKey(key) || !take(':')) throw new IllegalArgumentException();
                result.put(key, value(depth + 1));
                space();
            } while (take(','));
            if (!take('}')) throw new IllegalArgumentException();
            return result;
        }
        if (take('[')) {
            List<Object> result = new ArrayList<>();
            space();
            if (take(']')) return result;
            do {
                result.add(value(depth + 1));
                space();
            } while (take(','));
            if (!take(']')) throw new IllegalArgumentException();
            return result;
        }
        if (s.charAt(pos) == '"') return string();
        if (s.startsWith("null", pos)) { pos += 4; return null; }
        if (s.startsWith("true", pos)) { pos += 4; return true; }
        if (s.startsWith("false", pos)) { pos += 5; return false; }
        int start = pos;
        take('-');
        if (!take('0')) digits();
        boolean floating = take('.');
        if (floating) digits();
        if (take('e') || take('E')) {
            if (!take('+')) take('-');
            digits();
            floating = true;
        }
        if (pos - start > 64) throw new IllegalArgumentException();
        String number = s.substring(start, pos);
        if (!floating) return Long.valueOf(number);
        double d = Double.parseDouble(number);
        if (!Double.isFinite(d)) throw new IllegalArgumentException();
        return d;
    }

    private void digits() {
        int start = pos;
        while (pos < s.length() && s.charAt(pos) >= '0' && s.charAt(pos) <= '9') ++pos;
        if (start == pos) throw new IllegalArgumentException();
    }

    private String string() {
        if (!take('"')) throw new IllegalArgumentException();
        StringBuilder value = new StringBuilder();
        boolean pending = false;
        while (pos < s.length()) {
            char ch = s.charAt(pos++);
            if (ch == '"' && !pending) return value.toString();
            if (ch < 32 || value.length() >= 262144) throw new IllegalArgumentException();
            if (ch == '\\') {
                if (pos >= s.length()) throw new IllegalArgumentException();
                ch = s.charAt(pos++);
                if (ch == 'u') {
                    int code = 0;
                    for (int k = 0; k < 4; ++k) {
                        if (pos >= s.length()) throw new IllegalArgumentException();
                        char h = s.charAt(pos++);
                        int digit = Character.digit(h, 16);
                        if (h > 127 || digit < 0) throw new IllegalArgumentException();
                        code = code * 16 + digit;
                    }
                    ch = (char)code;
                } else {
                    int i = "\"\\/bfnrt".indexOf(ch);
                    if (i < 0) throw new IllegalArgumentException();
                    ch = "\"\\/\b\f\n\r\t".charAt(i);
                }
            }
            if (pending != Character.isLowSurrogate(ch)) throw new IllegalArgumentException();
            pending = Character.isHighSurrogate(ch);
            value.append(ch);
        }
        throw new IllegalArgumentException();
    }

    static String encode(Object value) {
        StringBuilder out = new StringBuilder();
        write(out, value);
        return out.toString();
    }

    private static void write(StringBuilder out, Object value) {
        if (value instanceof String) {
            out.append('"');
            String s = (String)value;
            for (int i = 0; i < s.length(); ++i) {
                char ch = s.charAt(i);
                if (ch == '"' || ch == '\\') out.append('\\').append(ch);
                else if (ch < 32 || ch >= 127 || ch == '<' || ch == '>' || ch == '&') {
                    out.append("\\u");
                    for (int shift = 12; shift >= 0; shift -= 4)
                        out.append(Character.forDigit((ch >> shift) & 15, 16));
                } else out.append(ch);
            }
            out.append('"');
        } else if (value instanceof Number) {
            out.append(value);
        } else if (value instanceof Map) {
            out.append('{');
            boolean comma = false;
            for (Map.Entry<?,?> e : ((Map<?,?>)value).entrySet()) {
                if (comma) out.append(',');
                write(out, e.getKey()); out.append(':'); write(out, e.getValue());
                comma = true;
            }
            out.append('}');
        } else if (value instanceof List) {
            out.append('[');
            boolean comma = false;
            for (Object item : (List<?>)value) {
                if (comma) out.append(',');
                write(out, item);
                comma = true;
            }
            out.append(']');
        } else throw new IllegalArgumentException();
    }
}
