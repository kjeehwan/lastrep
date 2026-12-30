package com.kjeehwan.lastrep.restalerts

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.facebook.react.bridge.*
import java.time.LocalTime
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter

// One local wall-clock reminder. Never uses the workout alarm, sound or notification IDs.
internal object BedtimeSchedule {
  private const val CHANNEL = "bedtime-reminders"
  private const val ID = 6302
  const val FIRE = "lastrep.bedtime.FIRE"
  private fun prefs(c: Context) = c.getSharedPreferences("bedtime-reminder", Context.MODE_PRIVATE)
  private fun manager(c: Context) = c.getSystemService(NotificationManager::class.java)
  private fun alarm(c: Context) = c.getSystemService(AlarmManager::class.java)
  private fun pending(c: Context) = PendingIntent.getBroadcast(c, ID,
    Intent(c, BedtimeReceiver::class.java).setAction(FIRE), PendingIntent.FLAG_IMMUTABLE)
  private fun allowed(c: Context) = manager(c).areNotificationsEnabled() &&
    manager(c).getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE

  private fun checkOwner(c: Context, uid: String) {
    check(uid.isNotBlank() && prefs(c).getString("uid", "") == uid) { "Account changed. Reopen the planner." }
  }

  @Synchronized fun owner(c: Context, uid: String) {
    if (prefs(c).getString("uid", "") != uid) {
      check(prefs(c).edit().clear().putString("uid", uid).commit())
      alarm(c).cancel(pending(c))
      manager(c).cancel(ID)
    } else if (uid.isNotEmpty()) {
      restore(c, catchUp = true)
    }
  }

  @Synchronized fun read(c: Context, uid: String): WritableMap {
    checkOwner(c, uid)
    val p = prefs(c)
    return Arguments.createMap().apply {
      putString("wake", p.getString("wake", ""))
      putInt("lead", p.getInt("lead", 30))
      putBoolean("enabled", p.getBoolean("enabled", false))
      putBoolean("allowed", allowed(c))
      putBoolean("exact", RestAlerts.exactAllowed(c))
    }
  }

  private fun schedule(c: Context, wake: String, target: Int, lead: Int): Long {
    val at = LocalTime.parse(wake).minusMinutes((target + lead).toLong())
    val now = ZonedDateTime.now()
    var date = now.toLocalDate()
    if (!date.atTime(at).atZone(now.zone).isAfter(now)) date = date.plusDays(1)
    val due = date.atTime(at).atZone(now.zone).toInstant().toEpochMilli()
    // Reuse the same PendingIntent so changing modes replaces the previous alarm.
    val alarms = alarm(c)
    val operation = pending(c)
    if (RestAlerts.exactAllowed(c)) {
      try {
        alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, due, operation)
        return due
      } catch (_: SecurityException) {
        // Access can change between the permission check and the platform call.
      }
    }
    alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, due, operation)
    return due
  }

  @Synchronized fun save(c: Context, uid: String, wake: String, target: Int, lead: Int, enabled: Boolean) {
    checkOwner(c, uid)
    require(target in 1..1440 && lead in listOf(15, 30, 45, 60))
    if (enabled) {
      manager(c).createNotificationChannel(NotificationChannel(CHANNEL, "Bedtime reminders", NotificationManager.IMPORTANCE_DEFAULT))
      check(allowed(c)) { "Allow bedtime notifications in Android settings." }
    }
    val due = if (enabled) schedule(c, wake, target, lead) else 0L
    check(prefs(c).edit().putString("wake", wake).putInt("target", target).putInt("lead", lead)
      .putLong("due", due).putBoolean("enabled", enabled).commit())
    if (!enabled) alarm(c).cancel(pending(c))
    manager(c).cancel(ID)
  }

  @Synchronized fun target(c: Context, uid: String, minutes: Int) {
    val p = prefs(c)
    if (uid.isBlank() || uid != p.getString("uid", "") || !p.getBoolean("enabled", false) ||
      minutes !in 1..1440 || minutes == p.getInt("target", 0)) return
    val due = schedule(c, p.getString("wake", "")!!, minutes, p.getInt("lead", 30))
    check(p.edit().putInt("target", minutes).putLong("due", due).commit())
  }

  @Synchronized fun restore(c: Context, fire: Boolean = false, catchUp: Boolean = false) {
    val p = prefs(c)
    if (!p.getBoolean("enabled", false) || p.getString("uid", "").isNullOrEmpty()) return
    val wake = p.getString("wake", "")!!
    val target = p.getInt("target", 0)
    val lead = p.getInt("lead", 30)
    val delay = System.currentTimeMillis() - p.getLong("due", 0)
    if (fire && delay < 0) return // replaced alarm already queued for delivery
    val due = schedule(c, wake, target, lead)
    check(p.edit().putLong("due", due).commit())
    // Opening the app while an inexact alarm is late must not skip today's reminder.
    if ((!fire && !catchUp) || delay < 0 || delay >= lead * 60000L || !allowed(c)) return
    val bedtime = LocalTime.parse(wake).minusMinutes(target.toLong()).format(DateTimeFormatter.ofPattern("HH:mm"))
    val launch = c.packageManager.getLaunchIntentForPackage(c.packageName) ?: return
    val tap = PendingIntent.getActivity(c, ID, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val notification = Notification.Builder(c, CHANNEL)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle("Time to wind down")
      .setContentText("Your planned bedtime is $bedtime.").setVisibility(Notification.VISIBILITY_PRIVATE)
      .setContentIntent(tap).setAutoCancel(true).setTimeoutAfter(lead * 60000L - delay).build()
    manager(c).notify(ID, notification)
  }
}

class BedtimeReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    try {
      val granted = intent.action == AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED
      BedtimeSchedule.restore(context, fire = intent.action == BedtimeSchedule.FIRE, catchUp = granted)
    }
    catch (e: Exception) { android.util.Log.w("BedtimeReminder", "Could not restore reminder", e) }
  }
}

class BedtimeModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  companion object { const val NAME = "BedtimeReminder" }
  override fun getName() = NAME
  private fun perform(p: Promise, action: () -> Unit) {
    try { action(); p.resolve(null) } catch (e: Exception) { p.reject("BEDTIME", e) }
  }
  @ReactMethod fun setOwner(uid: String, p: Promise) = perform(p) { BedtimeSchedule.owner(context, uid) }
  @ReactMethod fun setTarget(uid: String, minutes: Int, p: Promise) = perform(p) { BedtimeSchedule.target(context, uid, minutes) }
  @ReactMethod fun read(uid: String, p: Promise) {
    try { p.resolve(BedtimeSchedule.read(context, uid)) } catch (e: Exception) { p.reject("BEDTIME", e) }
  }
  @ReactMethod fun save(uid: String, wake: String, minutes: Int, lead: Int, enabled: Boolean, p: Promise) =
    perform(p) { BedtimeSchedule.save(context, uid, wake, minutes, lead, enabled) }
}
