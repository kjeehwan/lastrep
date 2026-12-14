package com.kjeehwan.lastrep

import android.app.Application
import android.content.res.Configuration

import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.ReactPackage
import com.facebook.react.ReactHost
import com.facebook.react.common.ReleaseLevel
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint
import com.kjeehwan.lastrep.restalerts.RestAlertsPackage
import com.kjeehwan.lastrep.gesture.WorkoutGestureTextInputPackage
import com.kjeehwan.lastrep.samsunghealth.SamsungHealthBodyCompositionPackage
import com.kjeehwan.lastrep.workoutnative.WorkoutSetListPackage
import com.kjeehwan.lastrep.timewheel.MealTimeWheelPackage
import com.kjeehwan.lastrep.systembars.NotebookSystemBarsPackage

import expo.modules.ApplicationLifecycleDispatcher
import expo.modules.ExpoReactHostFactory

class MainApplication : Application(), ReactApplication {
  private fun getAppPackages(): List<ReactPackage> =
      PackageList(this).packages.apply {
        add(WorkoutGestureTextInputPackage())
        add(WorkoutSetListPackage())
        add(MealTimeWheelPackage())
        add(NotebookSystemBarsPackage())
        add(RestAlertsPackage())
        add(SamsungHealthBodyCompositionPackage())
      }

  override val reactHost: ReactHost by lazy {
    ExpoReactHostFactory.getDefaultReactHost(
      context = applicationContext,
      packageList = getAppPackages()
    )
  }

  override fun onCreate() {
    super.onCreate()
    DefaultNewArchitectureEntryPoint.releaseLevel = try {
      ReleaseLevel.valueOf(BuildConfig.REACT_NATIVE_RELEASE_LEVEL.uppercase())
    } catch (e: IllegalArgumentException) {
      ReleaseLevel.STABLE
    }
    loadReactNative(this)
    ApplicationLifecycleDispatcher.onApplicationCreate(this)
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    ApplicationLifecycleDispatcher.onConfigurationChanged(this, newConfig)
  }
}
