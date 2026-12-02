import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
await build({ entryPoints: [path.join(root, 'scripts/build/file-manager-editor-entry.js')], bundle: true, minify: true, format: 'iife', globalName: 'FileEditorRenderer', platform: 'browser', target: ['es2020'], legalComments: 'inline', outfile: path.resolve(root, '../back-end/modules/file-manager/public/file-editor-renderer.js') })
