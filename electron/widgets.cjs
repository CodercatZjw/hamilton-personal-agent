const { app, ipcMain, protocol, shell, session } = require('electron')
const { randomUUID } = require('node:crypto')
const inlineRuntime = require('./inline-runtime.cjs')

// Only the isolated frame may use this scheme. Each preview gets its own short-lived URL.
const scheme = 'cabinet-card'
const frames = new Map()
protocol.registerSchemesAsPrivileged([{ scheme, privileges: { standard: true, secure: true } }])
const policy = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'font-src data:',
  "connect-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
  'sandbox allow-scripts',
].join('; ')

function isHost(event) {
  return !!event.senderFrame && event.senderFrame === event.sender.mainFrame
}
app.whenReady().then(() => {
  const handler = (request) => {
    const frame = frames.get(request.url)
    if (!frame) return new Response('Card unavailable', { status: 404 })
    return new Response(frame.html + inlineRuntime, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': policy,
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
        'Permissions-Policy':
          'camera=(), microphone=(), geolocation=(), display-capture=(), clipboard-read=(), clipboard-write=(), usb=(), serial=(), hid=()',
      },
    })
  }
  protocol.handle(scheme, handler)
  if (process.argv.includes('--demo')) session.fromPartition('cabinet-demo').protocol.handle(scheme, handler)
})

ipcMain.handle('misc:mount', (event, html) => {
  if (!isHost(event) || typeof html !== 'string' || Buffer.byteLength(html) > 8 * 1024 * 1024) return null
  const url = scheme + '://' + randomUUID() + '/'
  frames.set(url, { owner: event.sender.id, html })
  return url
})
ipcMain.on('misc:unmount', (event, url) => {
  if (isHost(event) && frames.get(url)?.owner === event.sender.id) frames.delete(url)
})
ipcMain.handle('misc:open-link', async (event, href) => {
  if (!isHost(event) || typeof href !== 'string') return false
  try {
    const url = new URL(href)
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return false
    await shell.openExternal(url.href)
    return true
  } catch {
    return false
  }
})
module.exports = function guardFrames(contents) {
  const owner = contents.id
  contents.on('will-frame-navigate', (event) => {
    if (event.isMainFrame || frames.get(event.url)?.owner !== owner) event.preventDefault()
  })
  const clear = () => {
    for (const [url, frame] of frames) if (frame.owner === owner) frames.delete(url)
  }
  contents.on('destroyed', clear)
  contents.on('render-process-gone', clear)
  contents.on('did-navigate', clear)
}
