package com.lab.x8;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.net.ConnectivityManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import java.util.concurrent.atomic.AtomicBoolean;

/** Persistent, OS-scheduled checks. This service never launches a screen. */
public final class UpdateJob extends JobService {
    private static final int ID = 80014;
    static final long DAY = 86400000L;
    private final Handler main = new Handler(Looper.getMainLooper());
    private AtomicBoolean running;

    static boolean schedule(Context context, boolean enabled) {
        try {
            JobScheduler jobs = context.getSystemService(JobScheduler.class);
            if (jobs == null) return false;
            if (!enabled || Updates.publicFeed(context)) { jobs.cancel(ID); return false; }
            if (jobs.getPendingJob(ID) != null) return true;
            JobInfo info = new JobInfo.Builder(ID, new ComponentName(context, UpdateJob.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_UNMETERED)
                    .setPersisted(true).setPeriodic(DAY).build();
            return jobs.schedule(info) == JobScheduler.RESULT_SUCCESS;
        } catch (RuntimeException e) { return false; }
    }

    @Override public boolean onStartJob(JobParameters params) {
        if (Updates.publicFeed(this) || !Updates.enabled(this)) return false;
        ConnectivityManager cm = getSystemService(ConnectivityManager.class);
        if (cm == null || (Build.VERSION.SDK_INT >= 28 && (params.getNetwork() == null
                || !params.getNetwork().equals(cm.getActiveNetwork())))) return false;
        AtomicBoolean cancel = new AtomicBoolean();
        running = cancel;
        boolean started = Updates.background(this, cancel, () -> main.post(() -> {
            if (running == cancel) {
                running = null;
                jobFinished(params, false);
            }
        }));
        if (!started) running = null;
        return started;
    }

    @Override public boolean onStopJob(JobParameters params) {
        if (running != null) running.set(true);
        running = null;
        return false;
    }
}
