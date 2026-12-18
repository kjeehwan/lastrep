package com.kjeehwan.lastrep.samsunghealth

import com.facebook.react.BaseReactPackage
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext

class SamsungHealthBodyCompositionPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
    if (name == SamsungHealthBodyCompositionModule.NAME) SamsungHealthBodyCompositionModule(reactContext) else null

  override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
    val name = SamsungHealthBodyCompositionModule.NAME
    mapOf(name to ReactModuleInfo(
      name, SamsungHealthBodyCompositionModule::class.java.name,
      canOverrideExistingModule = false, needsEagerInit = false,
      isCxxModule = false, isTurboModule = false
    ))
  }
}
