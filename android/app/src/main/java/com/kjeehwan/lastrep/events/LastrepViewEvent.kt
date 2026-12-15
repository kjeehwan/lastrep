package com.kjeehwan.lastrep.events

import android.view.View
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event

private class LastrepViewEvent(
  surfaceId: Int,
  tag: Int,
  private val name: String,
  private val payload: WritableMap
) : Event<LastrepViewEvent>(surfaceId, tag) {
  override fun getEventName() = name
  override fun getEventData() = payload
  // Consecutive changes can refer to different rows or fields.
  override fun canCoalesce() = false
}

internal fun View.emitLastrepEvent(tag: Int, name: String, payload: WritableMap) {
  val reactContext = context as? ReactContext ?: return
  if (tag == View.NO_ID) return
  UIManagerHelper.getEventDispatcher(reactContext)
    ?.dispatchEvent(LastrepViewEvent(UIManagerHelper.getSurfaceId(reactContext), tag, name, payload))
}
