import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { gzip } from 'node:zlib'

const compress = promisify(gzip)
const output = path.resolve(process.env.UNI_OUTPUT_DIR || fileURLToPath(new URL('../../dist/build/h5/', import.meta.url)))
const assetPattern = /\.(?:js|mjs|css|html)$/i
let count = 0

async function compressDirectory(directory) {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      await compressDirectory(file)
    } else if (entry.isFile() && assetPattern.test(entry.name)) {
      const original = await fs.readFile(file)
      const compressed = original.length >= 1024 ? await compress(original) : null
      if (compressed && compressed.length < original.length) {
        await fs.writeFile(file + '.gz', compressed)
        count++
      } else {
        await fs.rm(file + '.gz', { force: true })
      }
    }
  }
}

await fs.access(path.join(output, 'index.html'))
await compressDirectory(output)
console.log(`[h5-gzip] Wrote ${count} compressed assets in ${output}`)
