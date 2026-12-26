// This small helper runs inside the opaque, sandboxed card, never in the host.
// The host only consumes bounded layout values. It does not provide an IPC bridge.
function fitCard() {
  if (!document.body) return
  const garden = document.querySelector('#hlm-local-garden')
  const scene = garden?.querySelector('#hlm-interactive')
  if (garden?.querySelector('.garden-cover') && scene) {
    // The exported garden is a full page. Let its artwork fill the tile and
    // let the host display the external URL, without changing the saved HTML.
    const style = document.createElement('style')
    style.textContent = `
      html, body { padding: 0 !important; margin: 0 !important; background: transparent !important; }
      body main { max-width: none; }
      body #hlm-local-garden .garden-address { display: none; }
      body #hlm-local-garden .garden-cover {
        height: clamp(204px, 44cqw, 680px);
        border-radius: 0;
      }
      body #hlm-local-garden .garden-stage {
        height: 100dvh;
        border-radius: 0;
      }
      html[data-expanded] body #hlm-local-garden :is(.garden-cover,.garden-stage) { height: 100dvh; }
      @container (max-width: 345px) {
        body #hlm-local-garden .garden-dock {
          flex-direction: column;
          align-items: flex-start;
          gap: 12px;
          padding: 44px 14px 14px;
        }
        body #hlm-local-garden .garden-dock .btn { min-height: 32px; padding: 7px 12px; }
      }
    `
    document.head.appendChild(style)
  }

  let previous = 0
  let inScene = false
  let pending = 0
  function measure() {
    pending = 0
    if (!document.body || document.documentElement.hasAttribute('data-expanded')) return
    const bounds = document.body.getBoundingClientRect()
    const margin = parseFloat(getComputedStyle(document.body).marginBottom) || 0
    const size = Math.ceil(bounds.bottom + window.scrollY + margin)
    const active = !!scene && !scene.hidden
    if (size <= 0 || (size === previous && inScene === active)) return
    previous = size
    inScene = active
    window.parent.postMessage({ type: 'cabinet:height', size, scene: active }, '*')
  }
  function schedule() {
    if (!pending) pending = requestAnimationFrame(measure)
  }
  window.addEventListener('message', (event) => {
    if (event.source !== parent || event.data?.type !== 'cabinet:expanded') return
    document.documentElement.toggleAttribute('data-expanded', event.data.expanded === true)
    previous = 0
    schedule()
  })
  const observer = new ResizeObserver(schedule)
  observer.observe(document.body)
  if (scene) new MutationObserver(schedule).observe(scene, { attributes: true, attributeFilter: ['hidden'] })
  window.addEventListener('resize', schedule)
  window.addEventListener('load', schedule)
  measure()
}

// Append after the original scripts so selectors and document.currentScript
// in the imported file keep their normal meaning. The host CSP still applies.
module.exports = '\n<script>(' + fitCard.toString() + ')()</script>'
