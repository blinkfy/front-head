import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js/lib/common'
import properties from 'highlight.js/lib/languages/properties'
import dockerfile from 'highlight.js/lib/languages/dockerfile'
import nginx from 'highlight.js/lib/languages/nginx'

hljs.registerLanguage('properties', properties)
hljs.registerLanguage('dockerfile', dockerfile)
hljs.registerLanguage('nginx', nginx)

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
const aliases = { js: 'javascript', mjs: 'javascript', cjs: 'javascript', ts: 'typescript', tsx: 'typescript', jsx: 'javascript', vue: 'xml', html: 'xml', htm: 'xml', xhtml: 'xml', svg: 'xml', yml: 'yaml', sh: 'bash', ps1: 'powershell', py: 'python', rb: 'ruby', c: 'cpp', h: 'cpp', cs: 'csharp', rs: 'rust', md: 'markdown', toml: 'ini', cfg: 'ini', conf: 'ini', env: 'ini', properties: 'properties' }
function language(name) {
  const filename = String(name || '').toLowerCase().split(/[\\/]/).pop()
  if (/^\.env(?:\.|$)/.test(filename)) return 'ini'
  if (/^dockerfile(?:\.|$)/.test(filename)) return 'dockerfile'
  if (/^makefile(?:\.|$)/.test(filename)) return 'makefile'
  if (/^nginx(?:\.|$)/.test(filename)) return 'nginx'
  const extension = filename.split('.').pop()
  const result = aliases[extension] || extension
  return hljs.getLanguage(result) ? result : ''
}
function highlightGeneric(text) {
  // Conservative tokenization: no guessed language and no modification of source text.
  const tokens = /(^[ \t]*(?:#|;|\/\/)[^\n]*$)|(^[ \t]*[A-Za-z_][\w.-]*(?=[ \t]*[=:]))|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b(?:true|false|null|none|yes|no|on|off|enabled|disabled)\b)|(\b\d+(?:\.\d+)?\b)|(\b(?:const|let|var|function|return|class|if|else|for|while|import|export|def)\b)/gim
  let html = '', last = 0, match, found = false
  while ((match = tokens.exec(text))) {
    found = true
    const kind = match[1] ? 'comment' : match[2] ? 'attr' : match[3] ? 'string' : match[4] ? 'literal' : match[5] ? 'number' : 'keyword'
    html += escapeHtml(text.slice(last, match.index)) + `<span class="hljs-${kind}">${escapeHtml(match[0])}</span>`
    last = tokens.lastIndex
  }
  return { html: html + escapeHtml(text.slice(last)), highlighted: found }
}
function highlight(source, name) {
  const text = String(source || '')
  const lang = language(name)
  if (text.length > 120000) return { html: escapeHtml(text), highlighted: false }
  if (!lang || lang === 'plaintext') return highlightGeneric(text)
  try { return { html: hljs.highlight(text, { language: lang, ignoreIllegals: true }).value, highlighted: true } }
  catch (_) { return { html: escapeHtml(text), highlighted: false } }
}
const markdown = new MarkdownIt({ html: false, linkify: false, highlight: (code, info) => highlight(code, String(info || '').trim().split(/\s+/)[0]).html })
const linkOpen = markdown.renderer.rules.link_open || ((tokens, index, options, env, self) => self.renderToken(tokens, index, options))
markdown.renderer.rules.link_open = (tokens, index, options, env, self) => {
  tokens[index].attrSet('target', '_blank'); tokens[index].attrSet('rel', 'noopener noreferrer')
  return linkOpen(tokens, index, options, env, self)
}
export function renderMarkdown(source) { return markdown.render(String(source || '')) }
export { highlight }
