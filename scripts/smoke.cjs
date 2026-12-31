// Run npm run test:smoke. Launch the real main process five times against
// temporary profile directories. No personal files or clipboard contents needed.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const assert = require('node:assert/strict')
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

if (!process.versions.electron) {
  const { execFileSync } = require('node:child_process')
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'cabinet-smoke-'))
  try {
    for (const mode of ['write', 'demo-first', 'read', 'demo-again', 'empty']) {
      const args = [__filename, mode, scratch]
      if (mode.startsWith('demo-')) args.push('--demo')
      execFileSync(require('electron'), args, { windowsHide: true, stdio: 'inherit', timeout: 60_000 })
      assert.equal(fs.readFileSync(path.join(scratch, mode), 'utf8'), 'passed')
      console.log('PASS', mode)
    }
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
  }
} else {
  const { app } = require('electron')
  const [mode, scratch] = process.argv.slice(2)
  assert.equal(path.dirname(scratch), path.resolve(os.tmpdir()))
  assert.ok(path.basename(scratch).startsWith('cabinet-smoke-'))
  app.setPath('appData', scratch)
  app.commandLine.appendSwitch('force-device-scale-factor', '1')
  app.once('browser-window-created', (_, win) => {
    win.show = () => {}
    win.focus = () => {}
    win.webContents.setBackgroundThrottling(false)
    win.webContents.once('did-finish-load', async () => {
      try {
        const demo = mode.startsWith('demo-')
        const expected = path.join(scratch, 'The Cabinet Workspace' + (demo ? ' Demo' : ''))
        assert.equal(app.getPath('userData'), expected)
        assert.equal(app.getPath('sessionData'), expected)
        assert.equal(win.webContents.session.isPersistent(), !demo)
        await exercise(win, mode, demo)
        fs.writeFileSync(path.join(scratch, mode), 'passed')
        app.exit(0)
      } catch (error) {
        console.error(mode, error)
        app.exit(1)
      }
    })
  })
  require('../electron/main.cjs')
}

async function until(read, description) {
  const end = Date.now() + 10_000
  while (Date.now() < end) {
    const result = await read()
    if (result) return result
    await pause(65)
  }
  throw Error('Timed out waiting for ' + description)
}

async function exercise(win, mode, demo) {
  const contents = win.webContents
  const js = (fn, ...args) => contents.executeJavaScript('(' + fn + ')(...' + JSON.stringify(args) + ')')
  const count = (selector) => js((s) => document.querySelectorAll(s).length, selector)
  const find = (selector) => until(() => count(selector), selector)
  const content = (selector = 'main:not([hidden])') => js((s) => document.querySelector(s)?.innerText || '', selector)
  const tap = async (selector) => {
    await find(selector)
    await js((s) => document.querySelector(s).click(), selector)
    await pause(60)
  }
  const fill = async (selector, value) => {
    await find(selector)
    await js((s, value) => {
      const field = document.querySelector(s)
      field.focus()
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value').set.call(field, value)
      field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
    }, selector, value)
  }
  const nav = async (label) => {
    await js((label) => {
      const item = [...document.querySelectorAll('nav button')].find((el) => el.querySelector('span').textContent === label)
      if (!item) throw Error('Missing navigation ' + label)
      item.click()
    }, label)
    await until(async () => (await content('nav [aria-current] span')) === label, label)
    await pause(80)
  }
  const key = async (key, ctrl = true) => {
    await js((key, ctrlKey) => {
      document.querySelector('main:not([hidden])').dispatchEvent(
        new KeyboardEvent('keydown', { key, ctrlKey, bubbles: true, cancelable: true }),
      )
    }, key, ctrl)
    await pause(75)
  }
  const saved = async () => {
    await find('.workspace[data-storage="saved"]')
    assert.equal(await count('.storage-warning'), 0)
  }
  const submit = async () => {
    await tap('dialog button[type=submit]:enabled')
    await until(async () => !(await count('dialog[open]')), 'editor close')
    await saved()
  }
  const currentFrame = (selector) => until(async () => {
    for (const frame of contents.mainFrame.frames) {
      if (!frame.url.startsWith('cabinet-card:')) continue
      if (await frame.executeJavaScript('!!document.querySelector(' + JSON.stringify(selector) + ')')) return frame
    }
  }, 'widget ' + selector)

  await find('.cabinet-home')
  assert.equal(await js(() => window.desktop.isDemo), demo)
  if (demo) {
    assert.deepEqual(await js(() => window.desktop.readSettings()), { startup: 'unsupported', tray: false, keepOpen: false })
    assert.match(await content(), /在天台拍月亮/)
    assert.doesNotMatch(await content(), /独立模式/)
    assert.equal(await count('[data-entry=borrow] .desk-check[aria-checked=false]'), 1)
    // The input is parsed before the widget binds its listeners and paints.
    const moon = await currentFrame('#moon[data-ready="true"]')
    assert.equal(await moon.executeJavaScript('document.querySelector("#slider").value'), '10')
    await moon.executeJavaScript('document.querySelector(\'[data-day="14.8"]\').click()')
    await until(() => moon.executeJavaScript('document.querySelector("#light").textContent === "100%" && document.querySelector("#slider").value === "14.8"'), 'full moon')
    await tap('[data-entry=borrow] .desk-check')
    await find('[data-entry=borrow] .desk-check[aria-checked=true]')
    await nav('人际关系')
    win.setContentSize(1040, 624)
    await tap('.profile')
    await find('.agent')
    await js(() => document.fonts.ready.then(() => true))
    const nodes = await js(() => {
      const viewport = document.querySelector('.network-scroll').getBoundingClientRect()
      return [...document.querySelectorAll('.center-node,.contact-node')].map((el) => {
        const node = el.getBoundingClientRect()
        return node.left >= viewport.left && node.right <= viewport.right &&
          node.top >= viewport.top && node.bottom <= viewport.bottom
      })
    })
    assert.equal(nodes.length, 7)
    assert.ok(nodes.every(Boolean), 'Contact nodes fit in the compact window')
    await tap('.center-node')
    await tap('[title="解除关联 · 器材借用处"]')
    await submit()
    assert.equal(await count('.edges path'), 5)
    return
  }

  assert.doesNotMatch(await content(), /在天台拍月亮/)
  if (mode === 'write') {
    assert.equal(await count('.desk [data-entry]'), 0)
    await nav('想法与思考')
    await tap('.collection .head-actions .gold-button')
    await fill('dialog textarea', '独立模式下写的第一段思考')
    await submit()
    await tap('[title="从这条想法创建待办"]')
    assert.equal(await js(() => document.querySelector('dialog [data-initial]').value), '独立模式下写的第一段思考')
    await fill('dialog [data-initial]', '明天完成实测')
    await submit()
    assert.match(await content('.related-items'), /明天完成实测/)
    await nav('待办')
    await tap('.marker')
    await find('[data-complete=true]')
    await nav('人际关系')
    await tap('.collection .head-actions .gold-button')
    await fill('dialog [data-initial]', '影像社伙伴')
    await submit()
    await tap('.left .add-node')
    await fill('dialog [data-initial]', '编辑部伙伴')
    await fill('.edit-connection input', '共同策展')
    await submit()
    await tap('.contact-index [title="影像社伙伴"]')
    await tap('.right .add-node')
    await fill('dialog [data-initial]', '影像资料入口')
    await fill('.edit-connection input', '帮助借阅')
    await submit()
    assert.equal(await count('.edges path'), 2)
    await tap('[title="列表视图"]')
    // Copied contacts should point to each other. External resources remain shared.
    await key('a')
    await key('d')
    assert.equal(await count('.entry'), 4)
    assert.equal(await count('.entry[data-selected=true]'), 2)
    assert.equal(await count('.entry[data-selected=false] .related-items button'), 3)
    await key('Delete', false)
    assert.equal(await count('.entry'), 2)
    await key('z')
    assert.equal(await count('.entry'), 4)
    await key('y')
    assert.equal(await count('.entry'), 2)
    await nav('资源渠道')
    assert.equal(await count('.related-items button'), 1)
    await tap('.entry-title')
    await fill('.edit-connection input', '借阅登记')
    await submit()
    await nav('卡片库')
    await fill('.quick-misc textarea', '<html><title>离线测试卡</title><button id="sample" onclick="this.innerText=42">点我</button></html>')
    await tap('.save-quick')
    await find('.misc-card')
    await saved()
  } else if (mode === 'read') {
    assert.match(await content(), /独立模式/)
    assert.match(await content(), /明天完成实测/)
    assert.equal(await count('.desk-check[aria-checked=true]'), 1)
    await nav('待办')
    assert.match(await content('.related-items'), /独立模式/)
    await nav('人际关系')
    await tap('.contact-index [title="影像社伙伴"]')
    assert.match(await content('.network-map'), /借阅登记/)
    assert.match(await content('.network-map'), /影像资料入口/)
    await nav('资源渠道')
    assert.match(await content('.related-items'), /影像社伙伴/)
    await tap('.entry-title')
    await tap('dialog .delete')
    await tap('dialog .delete')
    await find('.empty')
    await nav('人际关系')
    await tap('.contact-index [title="影像社伙伴"]')
    assert.equal(await count('.edges path'), 1)
    await key('z')
    assert.equal(await count('.edges path'), 2)
    await nav('卡片库')
    const frame = await currentFrame('#sample')
    assert.equal(await frame.executeJavaScript('sample.click();sample.innerText'), '42')
    await tap('.remove-misc')
    await until(async () => !(await count('.misc-card')), 'empty gallery')
    await saved()
  } else {
    await nav('卡片库')
    assert.equal(await count('.misc-card'), 0)
    await nav('资源渠道')
    assert.match(await content(), /借阅登记/)
    await nav('待办')
    // Check failed write recovery without changing the host filesystem.
    await js(() => {
      const original = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function () {
        IDBObjectStore.prototype.put = original
        throw Error('Simulated storage failure')
      }
    })
    await tap('.marker')
    await find('.storage-warning button')
    await tap('.storage-warning button')
    await saved()
  }
}
