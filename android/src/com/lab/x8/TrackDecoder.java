package com.lab.x8;

import android.content.ContentResolver;
import android.content.res.AssetFileDescriptor;
import android.media.AudioFormat;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.net.Uri;
import android.os.CancellationSignal;
import android.os.SystemClock;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.concurrent.TimeoutException;

/** Offline, bounded extraction of the opening section. No playback or audio capture. */
final class TrackDecoder {
    private static final int MAX_FILE = 512 * 1024 * 1024;
    private static final int MAX_PACKET = 1024 * 1024;
    private static final int MAX_BYTES = 64 * 1024 * 1024;

    static TrackRms analyze(ContentResolver resolver, Uri uri, CancellationSignal signal, long deadline)
            throws IOException, TimeoutException {
        MediaExtractor source = new MediaExtractor();
        try {
            // Use only a seekable, bounded descriptor from the Android picker.
            try (AssetFileDescriptor fd = resolver.openAssetFileDescriptor(uri, "r", signal)) {
                if (fd == null || fd.getLength() <= 0 || fd.getLength() > MAX_FILE)
                    throw new IOException();
                source.setDataSource(fd.getFileDescriptor(), fd.getStartOffset(), fd.getLength());
            }
            if (source.getTrackCount() < 1 || source.getTrackCount() > 32) throw new IOException();
            for (int i = 0; i < source.getTrackCount(); i++) {
                MediaFormat format = source.getTrackFormat(i);
                String mime = format.getString(MediaFormat.KEY_MIME);
                if (mime == null || !mime.startsWith("audio/")) continue;
                if (format.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE) &&
                        format.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE) > MAX_PACKET) throw new IOException();
                source.selectTrack(i);
                if ("audio/raw".equals(mime)) return raw(source, pcm(format), deadline);
                int channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
                int rate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE);
                if (channels < 1 || channels > 2 || rate < 8000 || rate > 192000)
                    throw new IOException();
                check(deadline);
                MediaCodec codec = MediaCodec.createDecoderByType(mime);
                try {
                    codec.configure(format, null, null, 0);
                    codec.start();
                    return decode(source, codec, deadline);
                } finally { codec.release(); }
            }
            throw new IOException();
        } finally { source.release(); }
    }

    private static TrackRms pcm(MediaFormat format) throws IOException {
        int encoding = format.containsKey(MediaFormat.KEY_PCM_ENCODING)
                ? format.getInteger(MediaFormat.KEY_PCM_ENCODING) : AudioFormat.ENCODING_PCM_16BIT;
        if (encoding != AudioFormat.ENCODING_PCM_16BIT &&
                encoding != AudioFormat.ENCODING_PCM_FLOAT) throw new IOException();
        return new TrackRms(format.getInteger(MediaFormat.KEY_SAMPLE_RATE),
                format.getInteger(MediaFormat.KEY_CHANNEL_COUNT), encoding == AudioFormat.ENCODING_PCM_FLOAT);
    }

    private static void check(long deadline) throws TimeoutException {
        if (Thread.currentThread().isInterrupted() || SystemClock.elapsedRealtime() >= deadline)
            throw new TimeoutException();
    }

    private static int packet(MediaExtractor source, ByteBuffer buffer, int left) throws IOException {
        if ((source.getSampleFlags() & MediaExtractor.SAMPLE_FLAG_ENCRYPTED) != 0)
            throw new IOException();
        buffer.clear();
        int n = source.readSampleData(buffer, 0);
        if (n == 0 || n > left || n > MAX_PACKET || n > buffer.capacity()) throw new IOException();
        return n;
    }

    private static TrackRms raw(MediaExtractor source, TrackRms rms, long deadline)
            throws IOException, TimeoutException {
        ByteBuffer buffer = ByteBuffer.allocateDirect(MAX_PACKET);
        int left = MAX_BYTES;
        while (!rms.full() && source.getSampleTrackIndex() >= 0) {
            check(deadline);
            int size = packet(source, buffer, left);
            if (size < 0) break;
            left -= size;
            buffer.position(0);
            buffer.limit(size);
            rms.add(buffer);
            source.advance();
        }
        return rms;
    }

    private static TrackRms decode(MediaExtractor source, MediaCodec codec, long deadline)
            throws IOException, TimeoutException {
        MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
        TrackRms rms = null;
        boolean drained = false;
        int left = MAX_BYTES;
        for (;;) {
            check(deadline);
            int input = drained ? -1 : codec.dequeueInputBuffer(0);
            if (input >= 0) {
                int n = source.getSampleTrackIndex() < 0 ? -1 :
                        packet(source, codec.getInputBuffer(input), left);
                if (n < 0) {
                    codec.queueInputBuffer(input, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                    drained = true;
                } else {
                    left -= n;
                    codec.queueInputBuffer(input, 0, n, source.getSampleTime(), 0);
                    source.advance();
                }
            }
            int output = codec.dequeueOutputBuffer(info, input >= 0 ? 0 : 5000);
            if (output == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                TrackRms next = pcm(codec.getOutputFormat());
                if (rms != null && (rms.rate != next.rate || rms.channels != next.channels ||
                        rms.floating != next.floating)) throw new IOException();
                if (rms == null) rms = next;
            } else if (output >= 0) {
                try {
                    if (info.size > 0 && (info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0) {
                        if (rms == null) rms = pcm(codec.getOutputFormat(output));
                        ByteBuffer pcm = codec.getOutputBuffer(output);
                        if (pcm == null || pcm.remaining() != info.size || info.size > MAX_PACKET)
                            throw new IOException();
                        rms.add(pcm);
                    }
                } finally { codec.releaseOutputBuffer(output, false); }
                if (rms != null && rms.full()) return rms;
                if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                    if (rms == null) throw new IOException();
                    return rms;
                }
            }
        }
    }
}
