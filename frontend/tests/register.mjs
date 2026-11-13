import { registerHooks } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/') || specifier.startsWith('./')) {
      const base = specifier.startsWith('@/')
        ? new URL('../src/' + specifier.slice(2), import.meta.url)
        : new URL(specifier, context.parentURL)
      if (specifier.startsWith('@/') && existsSync(base)) return nextResolve(base.href, context)
      for (const extension of ['.ts', '.tsx']) {
        const url = new URL(base.href + extension)
        if (existsSync(url)) return nextResolve(url.href, context)
      }
    }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    const pathname = new URL(url).pathname
    if (pathname.endsWith('.tsx')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
          fileName: fileURLToPath(url),
          compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext },
        }).outputText,
      }
    }
    return nextLoad(url, context)
  },
})
