import { useEffect, useRef, useState } from 'react'

type OfflineState = 'unsupported' | 'preparing' | 'ready' | 'incomplete'
type Pack = { cached: number; total: number; bytes: number }
interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function displayMode() {
  return matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function requestPack(worker: ServiceWorker, message: 'STATUS' | 'REPAIR') {
  return new Promise<Pack>((resolve, reject) => {
    const channel = new MessageChannel()
    const timer = window.setTimeout(() => {
      channel.port1.close()
      reject(new Error('Offline pack timed out'))
    }, 25_000)
    channel.port1.onmessage = event => {
      window.clearTimeout(timer)
      channel.port1.close()
      if (event.data?.error) reject(new Error('Offline pack is unavailable'))
      else resolve(event.data)
    }
    worker.postMessage(message, [channel.port2])
  })
}

export function usePwa(ready: boolean) {
  const [prompt, setPrompt] = useState<InstallPrompt>()
  const [installed, setInstalled] = useState(displayMode)
  const [offline, setOffline] = useState<OfflineState>('unsupported')
  const [pack, setPack] = useState<Pack>()
  const [waiting, setWaiting] = useState<ServiceWorker>()
  const [applying, setApplying] = useState(false)
  const reload = useRef(false)
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined)

  useEffect(() => {
    const display = matchMedia('(display-mode: standalone)')
    const controller = new AbortController()
    const options = { signal: controller.signal }
    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault()
      setPrompt(event as InstallPrompt)
    }, options)
    window.addEventListener('appinstalled', () => {
      setInstalled(true)
      setPrompt(undefined)
    }, options)
    display.addEventListener('change', () => setInstalled(displayMode()), options)
    return () => controller.abort()
  }, [])

  async function check(worker: ServiceWorker, message: 'STATUS' | 'REPAIR') {
    try {
      const status = await requestPack(worker, message)
      setPack(status)
      setOffline(status.cached === status.total ? 'ready' : 'incomplete')
    } catch { setOffline('incomplete') }
  }

  useEffect(() => {
    if (!import.meta.env.PROD || !ready || !window.isSecureContext || !('serviceWorker' in navigator)) return
    const controller = new AbortController()
    const options = { signal: controller.signal }
    const serviceWorker = navigator.serviceWorker
    const scope = new URL(import.meta.env.BASE_URL, document.baseURI)
    const workerURL = new URL('sw.js', scope)
    const onController = () => {
      if (reload.current) { location.reload(); return }
      setWaiting(undefined)
      if (serviceWorker.controller) void check(serviceWorker.controller, 'STATUS')
    }
    serviceWorker.addEventListener('controllerchange', onController, options)
    window.addEventListener('online', () => {
      if (serviceWorker.controller) void check(serviceWorker.controller, 'STATUS')
      void registration.current?.update().catch(() => {})
    }, options)
    setOffline('preparing')
    void serviceWorker.register(workerURL, { scope: scope.href, updateViaCache: 'none' }).then(reg => {
      if (controller.signal.aborted) return
      registration.current = reg
      if (reg.waiting && reg.active) setWaiting(reg.waiting)
      const track = (worker: ServiceWorker | null) => {
        if (!worker) return
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && serviceWorker.controller) setWaiting(worker)
          if (worker.state === 'redundant' && !serviceWorker.controller) setOffline('incomplete')
        }, options)
      }
      track(reg.installing)
      reg.addEventListener('updatefound', () => track(reg.installing), options)
      // A complete pack can precede clients.claim() on first activation.
      if (serviceWorker.controller) void check(serviceWorker.controller, 'STATUS')
    }).catch(() => { if (!controller.signal.aborted) setOffline('incomplete') })
    return () => controller.abort()
  }, [ready])

  const retry = async () => {
    setOffline('preparing')
    const worker = navigator.serviceWorker?.controller
    if (worker) await check(worker, 'REPAIR')
    else {
      try {
        if (!registration.current) {
          const scope = new URL(import.meta.env.BASE_URL, document.baseURI)
          registration.current = await navigator.serviceWorker.register(new URL('sw.js', scope), { scope: scope.href, updateViaCache: 'none' })
        } else await registration.current.update()
        const installing = registration.current.installing
        if (!installing && !registration.current.active) setOffline('incomplete')
        if (installing) installing.addEventListener('statechange', () => {
          if (installing.state === 'redundant') setOffline('incomplete')
        })
      } catch { setOffline('incomplete') }
    }
  }

  return {
    offline, pack, waiting: !!waiting, applying,
    refreshStatus: () => {
      if (navigator.serviceWorker?.controller) void check(navigator.serviceWorker.controller, 'STATUS')
    },
    retry, installed,
    canInstall: !installed && (!!prompt || ('standalone' in navigator && navigator.maxTouchPoints > 0)),
    manualInstall: !prompt,
    install: async () => {
      if (!prompt) return
      setPrompt(undefined)
      try {
        if ((await prompt.prompt()).outcome === 'accepted') setInstalled(true)
      } catch { /* browser declined the prompt */ }
    },
    update: () => {
      if (!waiting || reload.current) return
      setApplying(true)
      reload.current = true
      waiting.postMessage('APPLY_UPDATE')
      window.setTimeout(() => {
        reload.current = false
        setApplying(false)
      }, 8000)
    },
  }
}

export type PwaState = ReturnType<typeof usePwa>
