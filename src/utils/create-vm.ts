import { VM, VMOptions } from "vm2";
import { JSDOM } from "jsdom";
import { deepmerge } from "@biggerstar/deepmerge";
import { createWxFakeDom } from "@/utils/wx-dom";

/**
 * 把宿主对象原型上的方法绑定到实例本身。
 * 部分小程序代码会把 document.createElement 之类的 DOM 方法取出来单独调用
 * （const ce = document.createElement; ce('div')），jsdom 会严格校验 this，
 * 不绑定就会报 `'createElement' called on an object that is not a valid instance of Document`
 * （issue #71）。
 */
function bindHostObjectMethods<T extends object>(obj: T): T {
  try {
    let proto = Object.getPrototypeOf(obj);
    while (proto && proto !== Object.prototype) {
      for (const prop of Object.getOwnPropertyNames(proto)) {
        if (prop === 'constructor') continue;
        const desc = Object.getOwnPropertyDescriptor(proto, prop);
        if (!desc || typeof desc.value !== 'function') continue;
        if (Object.prototype.hasOwnProperty.call(obj, prop)) continue;
        const value = (obj as any)[prop];
        if (typeof value !== 'function') continue;
        try {
          (obj as any)[prop] = value.bind(obj);
        } catch (e) {}
      }
      proto = Object.getPrototypeOf(proto);
      // 只处理 Document 自身原型链上的方法，最多向上几层
      if (proto && proto.constructor && proto.constructor.name === 'Node') break;
    }
  } catch (e) {}
  return obj;
}

export function createVM(vmOptions: VMOptions = {}) {
  const domBaseHtml = `<!DOCTYPE html><html lang="en"><head><title>''</title></head><body></body></html>`
  const dom = new JSDOM(domBaseHtml);
  const vm_window = dom.window
  const vm_navigator = dom.window.navigator
  const vm_document = bindHostObjectMethods(dom.window.document)
  const __wxAppCode__ = {}
  const fakeGlobal = {
    __wxAppCode__,
    publishDomainComponents: () => void 0,
  }
  Object.assign(vm_window, fakeGlobal)
  return new VM(deepmerge({
    sandbox: {
      ...createWxFakeDom(),
      setInterval: () => null,
      setTimeout: () => null,
      console: {
        ...console,  // 在 vm 执行的时候，对于小程序源码中的 info, log, warn 打印直接忽略
        log: ()=> void 0,
        warn: ()=> void 0,
        info: ()=> void 0,
      },
      window: vm_window,
      location: dom.window.location,
      navigator: vm_navigator,
      document: vm_document,
      define: () => void 0,
      require: () => void 0,
      requirePlugin: () => void 0,
      global: {
        __wcc_version__: 'v0.5vv_20211229_syb_scopedata',
      },
      System: {
        register: () => void 0,
      },
      __vd_version_info__: {},
      __wxAppCode__,
      __wxCodeSpace__: {
        setRuntimeGlobals: () => void 0,
        addComponentStaticConfig: () => void 0,
        setStyleScope: () => void 0,
        enableCodeChunk: () => void 0,
        initializeCodeChunk: () => void 0,
        addTemplateDependencies: () => void 0,
        batchAddCompiledScripts: () => void 0,
        batchAddCompiledTemplate: () => void 0,
      },
    }
  }, vmOptions));
}

export function runVmCode(vm: VM, code: string) {
  try {
    vm.run(code)
  } catch (e) {
    console.error(e.message)
  }
}
