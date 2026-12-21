import process from "node:process";

const proxyableSymbol = Symbol("proxyable");

// 未知属性只提示一次，并且默认静默（避免刷屏拖慢反编译）
// 需要排查缺失 API 时使用 WEDECODE_DEBUG=true 或 DEV=true 运行
const warnedUnknownProps = new Set<string>();
const debugUnknownProps =
  process.env.WEDECODE_DEBUG === "true" || process.env.DEV === "true";

const systemInfo = {
  brand: "devtools",
  model: "iPhone 6",
  system: "iOS 10.0.1",
  platform: "ios",
  pixelRatio: 2,
  screenWidth: 375,
  screenHeight: 667,
  windowWidth: 375,
  windowHeight: 667,
  statusBarHeight: 20,
  language: "zh_CN",
  version: "8.0.0",
  fontSizeSetting: 16,
  SDKVersion: "3.8.11",
  benchmarkLevel: 1,
  deviceOrientation: "portrait",
  theme: "light",
  host: { env: "WeChat" },
  enableDebug: false,
  safeArea: { left: 0, right: 375, top: 20, bottom: 667, width: 375, height: 647 },
};

/**
 * 目的是为了在 dom 上获取到未知属性的时候不会因为报错中断程序，
 * 而是返回一个代理化对象，这个对象会继续代理化未知属性，直到找到一个已知的属性为止。
 * 优点: 能杜绝大部分小程序源码的运行错误问题
 * 缺点: 不易获得 WX 官方API最新特性更新
 * */
function makeProxiesAble(defaultValue: Record<symbol | string, any>) {
  const knownProps = Object.keys(defaultValue);
  defaultValue[proxyableSymbol] = true;
  const chainableFallback = () => {
    const fn = function () {
      return makeProxiesAble({});
    };
    return new Proxy(fn, {
      get(t, prop) {
        if (prop === Symbol.toPrimitive) return () => "";
        if (typeof prop === "symbol") return void 0;
        return chainableFallback();
      },
      apply() {
        return makeProxiesAble({});
      },
      set() {
        return true;
      },
    });
  };
  return new Proxy(defaultValue, {
    get(target, prop) {
      const value = target[prop as keyof typeof target];
      if (typeof value === "function") {
        return value.bind(target);
      }
      if (
        value?.[proxyableSymbol] ||
        typeof value === "symbol" ||
        typeof prop === "symbol"
      ) {
        // 返回二级代理化对象
        return value;
      }
      if (knownProps.includes(prop as string)) {
        return value;
      }
      if (debugUnknownProps && !warnedUnknownProps.has(prop as string)) {
        warnedUnknownProps.add(prop as string);
        console.warn("获取到未知属性: 请反馈到 wedecode 项目中, 谢谢! ", prop);
      }
      // 返回函数代理，同时保证 <, >, + 等隐式转换不会死循环
      return chainableFallback();
    },
    set(target, prop, value) {
      target[prop as keyof typeof target] = value;
      return true;
    },
  });
}

const launchOptions = () => ({
  path: "",
  scene: 1001,
  query: {},
  shareTicket: "",
  referrerInfo: {},
  forwardMaterials: [],
  apiCategory: "default",
});

const WX_API = {
  // 小程序基础库版本。缺失时部分包（如云开发 SDK 注入代码）会把假对象当版本号解析，
  // 导致 while (v.length < len) v.push("0") 死循环（见 issue #82/#88/#91）
  version: makeProxiesAble({ version: "8.0.0" }),
  cloud: makeProxiesAble({
    init() {},
    callFunction() {},
    callContainer() {},
    uploadFile() {},
    downloadFile() {},
    database: () => makeProxiesAble({}),
    getOpenDataContext: () => makeProxiesAble({}),
    on: () => void 0,
    off: () => void 0,
    __getCloudTunnel__: undefined,
  }),
  request() {},
  getExtConfig() {},
  getExtConfigSync() {},
  postMessageToReferrerPage: function () {},
  postMessageToReferrerMiniProgram: function () {},
  onUnhandledRejection: function () {},
  onThemeChange: function () {},
  onPageNotFound: function () {},
  onLazyLoadError: function () {},
  onError: function () {},
  onAudioInterruptionEnd: function () {},
  onAudioInterruptionBegin: function () {},
  onAppShow: function () {},
  onAppHide: function () {},
  onEmbeddedMiniProgramHeightChange: function () {},
  onApiCategoryChange: function () {},
  offUnhandledRejection: function () {},
  offThemeChange: function () {},
  offPageNotFound: function () {},
  offLazyLoadError: function () {},
  offError: function () {},
  offAudioInterruptionEnd: function () {},
  offAudioInterruptionBegin: function () {},
  offAppShow: function () {},
  offAppHide: function () {},
  getStorageSync: function () {},
  setStorageSync: function () {},
  getStorage: function () {},
  setStorage: function () {},
  getSystemInfo(options?: any) {
    if (options && typeof options.success === "function") options.success(systemInfo);
    if (options && typeof options.complete === "function") options.complete(systemInfo);
    return systemInfo;
  },
  getSystemInfoSync() {
    return systemInfo;
  },
  getSystemInfoAsync(options?: any) {
    if (options && typeof options.success === "function") options.success(systemInfo);
    if (options && typeof options.complete === "function") options.complete(systemInfo);
  },
  getWindowInfo() {
    return {
      pixelRatio: 2,
      screenWidth: 375,
      screenHeight: 667,
      windowWidth: 375,
      windowHeight: 667,
      statusBarHeight: 20,
      safeArea: { left: 0, right: 375, top: 20, bottom: 667, width: 375, height: 647 },
    };
  },
  getAppBaseInfo() {
    return {
      SDKVersion: "3.8.11",
      language: "zh_CN",
      version: "8.0.0",
      theme: "light",
      fontSizeSetting: 16,
      host: { env: "WeChat" },
      enableDebug: false,
    };
  },
  getDeviceInfo() {
    return {
      brand: "devtools",
      model: "iPhone 6",
      system: "iOS 10.0.1",
      platform: "ios",
      pixelRatio: 2,
      screenWidth: 375,
      screenHeight: 667,
      windowWidth: 375,
      windowHeight: 667,
      statusBarHeight: 20,
      language: "zh_CN",
      version: "8.0.0",
      fontSizeSetting: 16,
      SDKVersion: "3.8.11",
      benchmarkLevel: 1,
      deviceOrientation: "portrait",
      theme: "light",
      host: { env: "WeChat" },
      enableDebug: false,
    };
  },
  getAccountInfoSync() {
    return {
      miniProgram: { appId: "", envVersion: "release", version: "" },
      plugin: { appId: "", version: "" },
    };
  },
  getLaunchOptionsSync() {
    return launchOptions();
  },
  getEnterOptionsSync() {
    return launchOptions();
  },
  getRealtimeLogManager() {
    return makeProxiesAble({
      log: (msg: string) => console.log(msg),
      err: (msg: string) => console.error(msg),
      tag: () => makeProxiesAble({}),
    });
  },
  getMenuButtonBoundingClientRect() {
    return {
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      width: 0,
      height: 0,
    };
  },
  // 云开发 SDK 内部会调用，缺失会触发未知属性告警（见 issue #76/#87）
  private_getUserAgent(callback?: (ua: string) => void) {
    if (typeof callback === "function") {
      try {
        callback("");
      } catch (e) {}
    }
  },
};

export function createWxFakeDom() {
  return makeProxiesAble({
    console,
    setTimeout,
    setInterval,
    clearTimeout,
    clearInterval,
    __wxConfig: {},
    App() {},
    Component() {},
    Page() {},
    getApp: () => ({}),
    require: () => void 0,
    module: {},
    exports: {},
    global: {},
    Behavior: function () {},
    getCurrentPages: () => [],
    requireMiniProgram: function () {},
    $gwx: () => void 0,
    WXWebAssembly: {},
    __wxCodeSpace__: {},
    wx: makeProxiesAble(WX_API),

    // 4.x support
    __appServiceSDK__: makeProxiesAble({
      loadSubpackage: () => void 0,
    }),
    __subContextEngine__: makeProxiesAble({
      injectEntryFile: () => void 0,
      loadJsFiles: () => void 0,
    }),
  });
}
