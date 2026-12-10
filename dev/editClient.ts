// Browser half of the local edit mode (see editMode.ts). Never part of the built site.
const FLAG = 'welearn-edit'
const HISTORY = 'welearn-edit-history'
const params = new URLSearchParams(location.search)
if (params.has('edit')) sessionStorage.setItem(FLAG, params.get('edit') === '0' ? '' : 'on')

if (sessionStorage.getItem(FLAG)) void start()

async function start() {
  let strings = new Map<string, number>() // trimmed text -> times it appears in the files
  let originals = new Map<string, string>() // trimmed text -> exact string
  let editing = true

  const norm = (s: string) => s.replace(/\s+/g, ' ').trim()
  async function load() {
    const list: string[] = (await (await fetch('/__edit/strings')).json()).strings
    strings = new Map()
    originals = new Map()
    for (const value of list) {
      strings.set(norm(value), (strings.get(norm(value)) ?? 0) + 1)
      originals.set(norm(value), value)
    }
  }

  const history = (): { from: string; to: string }[] => JSON.parse(sessionStorage.getItem(HISTORY) ?? '[]')

  const style = document.createElement('style')
  style.textContent = `
    [data-wl-edit] { outline: 2px dashed #c0267a !important; outline-offset: 2px; cursor: text !important; }
    .wl-ui, .wl-ui * { box-sizing: border-box; font: 500 14px/1.4 system-ui, sans-serif; color: #111; }
    .wl-ui { position: fixed; z-index: 2147483647; background: #fff; border: 2px solid #111; border-radius: 12px; box-shadow: 0 8px 30px #0004; padding: 12px; }
    .wl-bar { top: 8px; left: 50%; transform: translateX(-50%); width: max-content; max-width: calc(100vw - 16px); display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: center; }
    .wl-panel { left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(520px, calc(100vw - 24px)); max-height: 80vh; overflow: auto; }
    .wl-ui button { background: #fff; border: 1px solid #111; border-radius: 99px; padding: 6px 14px; cursor: pointer; }
    .wl-ui button.wl-main { background: #FE83BB; }
    .wl-ui textarea { display: block; width: 100%; min-height: 80px; margin: 6px 0; padding: 8px; border: 1px solid #111; border-radius: 8px; background: #fff; }`
  document.head.append(style)

  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
    const el = document.createElement(tag)
    el.textContent = text
    el.className = className
    return el
  }
  const button = (text: string, onClick: () => void, className = '') => {
    const b = make('button', text, className)
    b.type = 'button'
    b.addEventListener('click', onClick)
    return b
  }

  const bar = make('div', '', 'wl-ui wl-bar')
  const status = make('span', 'Edit mode: click outlined text to change it')
  const toggle = button('Pause editing', () => {
    editing = !editing
    toggle.textContent = editing ? 'Pause editing' : 'Resume editing'
    status.textContent = editing ? 'Edit mode: click outlined text to change it' : 'Paused: the page works normally'
    mark()
  })
  const undo = button('Undo', async () => {
    const past = history()
    const last = past.pop()
    if (!last) { status.textContent = 'Nothing to undo'; return }
    const error = await save(last.to, last.from)
    if (error) status.textContent = error
    else sessionStorage.setItem(HISTORY, JSON.stringify(past))
  })
  const exit = button('Exit', () => {
    sessionStorage.removeItem(FLAG)
    const url = new URL(location.href)
    url.searchParams.delete('edit')
    location.replace(url)
  })
  bar.append(status, toggle, undo, exit)

  async function save(from: string, to: string): Promise<string | null> {
    try {
      const res = await fetch('/__edit/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to }) })
      const body = await res.json()
      if (!res.ok) return body.error
      await load()
      status.textContent = 'Saved'
      setTimeout(mark, 600)
      return null
    } catch {
      return 'Could not reach the local server. Is it still running?'
    }
  }

  /** The editable texts that belong directly to one element. */
  function textsOf(el: Element): string[] {
    const texts = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => norm(n.textContent ?? ''))
    texts.push(norm(el.getAttribute('placeholder') ?? ''))
    // React can split one sentence into several text nodes, so also try the whole element.
    if (![...el.children].length) texts.push(norm(el.textContent ?? ''))
    return [...new Set(texts.filter((t) => strings.has(t)))]
  }

  function mark() {
    for (const el of document.querySelectorAll('body *')) {
      const on = editing && !el.closest('.wl-ui') && textsOf(el).length > 0
      if (on !== el.hasAttribute('data-wl-edit')) el.toggleAttribute('data-wl-edit', on)
    }
  }

  let panel: HTMLElement | null = null
  const closePanel = () => { panel?.remove(); panel = null }

  function openPanel(texts: string[], host: HTMLElement) {
    closePanel()
    panel = make('div', '', 'wl-ui wl-panel')
    for (const text of texts) {
      const from = originals.get(text)!
      const times = strings.get(text)!
      const box = make('textarea')
      box.value = from
      box.setAttribute('aria-label', 'New text')
      const note = make('div', times > 1 ? `This exact text is used in ${times} places. All of them will change.` : '')
      const submit = async () => {
        if (box.value === from) return closePanel()
        const error = await save(from, box.value)
        if (error) { note.textContent = error; return }
        sessionStorage.setItem(HISTORY, JSON.stringify([...history(), { from, to: box.value }]))
        closePanel()
      }
      box.addEventListener('keydown', (e) => {
        e.stopPropagation()
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submit() }
        if (e.key === 'Escape') { e.preventDefault(); closePanel() }
      })
      panel.append(box, note, button('Save', () => void submit(), 'wl-main'), ' ')
    }
    panel.append(button('Cancel', closePanel))
    host.append(panel)
    panel.querySelector('textarea')?.focus()
  }

  // Capture phase on window, so links and buttons do not act while their text is being edited.
  window.addEventListener('click', (event) => {
    const target = event.target as Element
    if (!editing || target.closest('.wl-ui')) return
    let el: Element | null = target
    for (let depth = 0; el && depth < 3; depth++, el = el.parentElement) {
      const texts = textsOf(el)
      if (!texts.length) continue
      event.preventDefault()
      event.stopImmediatePropagation()
      return openPanel(texts, el.closest('dialog') ?? document.body)
    }
  }, true)

  await load()
  document.body.append(bar)
  let pending = 0
  new MutationObserver((changes) => {
    if (changes.every((c) => (c.target as Element).closest?.('.wl-ui'))) return
    clearTimeout(pending)
    pending = window.setTimeout(mark, 200)
  }).observe(document.getElementById('root')!, { childList: true, subtree: true, characterData: true })
  mark()
}
