import { readdir } from 'node:fs/promises'
import { extname, join } from 'node:path'
const forbidden = new Set(['.ts','.tsx','.mts','.cts'])
const failures = []
async function walk(dir) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    if (['.git','node_modules','dist'].includes(item.name)) continue
    const path = join(dir, item.name)
    if (item.isDirectory()) await walk(path)
    else if (forbidden.has(extname(item.name)) || item.name === 'tsconfig.json') failures.push(path)
    else if (item.isFile() && /\.(vue|html)$/.test(item.name)) {
      const { readFile } = await import('node:fs/promises')
      if (/lang\\s*=\\s*["']ts["']/.test(await readFile(path,'utf8'))) failures.push(path + ' (lang=ts)')
    }
  }
}
await walk('.')
if (failures.length) { console.error('TypeScript gate failed:', failures.join(', ')); process.exit(1) }
console.log('TypeScript gate passed: no authored TypeScript files found.')
