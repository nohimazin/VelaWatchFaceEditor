import type { ResourceType } from "../core/model";
import type { TranslationKey } from "../i18n";
import type { ResourceGroupId } from "./manifestEditorSchema";

const RESOURCE_TYPE_KEYS: Record<ResourceType, TranslationKey> = {
  Image: "resource.typeImage",
  ImageArray: "resource.typeImageArray",
  Sprite: "resource.typeAnimation",
  File: "resource.typeFile",
  Translation: "resource.typeTranslation",
  DataItemText: "resource.typeSystemText",
  DataItemImageNumber: "resource.typeDigitImage",
  DataItemImageValues: "resource.typeRangeImage",
  DataItemPointer: "resource.typePointer",
  DataItemArcProgressBar: "resource.typeArcProgress",
  DataItemLineProgressBar: "resource.typeLinearProgress",
  Slot: "resource.typeWidget",
  Widget: "resource.typeComposite",
};

const RESOURCE_GROUP_KEYS: Record<ResourceGroupId, TranslationKey> = {
  base: "resource.groupBase",
  data: "resource.groupData",
  composite: "resource.groupComposite",
};

const THEME_TYPE_KEYS: Record<string, TranslationKey> = {
  normal: "canvas.normal",
  AOD: "canvas.aod",
};

const JUMP_APP_KEYS: Record<string, TranslationKey> = {
  pressure: "jumpApp.pressure",
  breath: "jumpApp.breath",
  heartrate: "jumpApp.heartrate",
  sleep: "jumpApp.sleep",
  SpO2: "jumpApp.SpO2",
  sport: "jumpApp.sport",
  activities: "jumpApp.activities",
  media: "jumpApp.media",
  settings: "jumpApp.settings",
  compass: "jumpApp.compass",
  flashlight: "jumpApp.flashlight",
  calendar: "jumpApp.calendar",
  remoteCamera: "jumpApp.remoteCamera",
  sportsRecord: "jumpApp.sportsRecord",
  alipay: "jumpApp.alipay",
  womenHealth: "jumpApp.womenHealth",
  chronograph: "jumpApp.chronograph",
  weather: "jumpApp.weather",
  phone: "jumpApp.phone",
  wxpay: "jumpApp.wxpay",
  timer: "jumpApp.timer",
  findPhone: "jumpApp.findPhone",
  alarm: "jumpApp.alarm",
  recorder: "jumpApp.recorder",
  barometer: "jumpApp.barometer",
  nfcCard: "jumpApp.nfcCard",
  voiceAssistant: "jumpApp.voiceAssistant",
  contact: "jumpApp.contact",
  sportsCourse: "jumpApp.sportsCourse",
  temperature: "jumpApp.temperature",
  share: "jumpApp.share",
  bloodPressure: "jumpApp.bloodPressure",
  ECG: "jumpApp.ECG",
  vitalityValue: "jumpApp.vitalityValue",
  jsApplication: "jumpApp.jsApplication",
  luaApplication: "jumpApp.luaApplication",
  trainingStatus: "jumpApp.trainingStatus",
  todo: "jumpApp.todo",
  miJia: "jumpApp.miJia",
  glucose: "jumpApp.glucose",
  sms: "jumpApp.sms",
  worldclock: "jumpApp.worldclock",
  perpetualcalendar: "jumpApp.perpetualcalendar",
  amap: "jumpApp.amap",
  intercom: "jumpApp.intercom",
  navigation: "jumpApp.navigation",
  research: "jumpApp.research",
  wechat: "jumpApp.wechat",
};

export function resourceTypeLabelKey(type: ResourceType): TranslationKey {
  return RESOURCE_TYPE_KEYS[type];
}

export function resourceGroupLabelKey(group: ResourceGroupId): TranslationKey {
  return RESOURCE_GROUP_KEYS[group];
}

export function themeTypeLabelKey(type: string): TranslationKey | undefined {
  return THEME_TYPE_KEYS[type];
}

export function jumpAppLabelKey(id: string): TranslationKey | undefined {
  return JUMP_APP_KEYS[id];
}
