export const W1_PALETTE = {
  outline: '#1B1F1A',
  dark_olive: '#2F3A25',
  olive: '#4F5E32',
  light_olive: '#7C8C4A',
  sand: '#C9B77A',
  cream: '#EFE6C0',
  orange: '#E8742A',
  light_orange: '#F5A04A',
  dark_orange: '#A8481B',
  steel_dark: '#3A4048',
  steel: '#6B7480',
  steel_light: '#A5AEB8',
  skin: '#E0A97A',
  skin_shade: '#B87C55',
  visor_cyan: '#5FD3E8',
  white: '#FFFFFF',
}

export const DEFAULT_SPRITE_SPECS = {
  hero_w1_sergeant: { frameWidth: 96, frameHeight: 96, frameCount: 27, pivot: { x: 48, y: 90 }, fps: 10 },
  boss_w1_syntax_golem: { frameWidth: 192, frameHeight: 192, frameCount: 21, pivot: { x: 96, y: 184 }, fps: 10 },
  enemy_w1_nan_slime: { frameWidth: 64, frameHeight: 64, frameCount: 14, pivot: { x: 32, y: 60 }, fps: 10 },
  enemy_w1_typo_bug: { frameWidth: 64, frameHeight: 64, frameCount: 14, pivot: { x: 32, y: 60 }, fps: 10 },
  ui_meter: { frameWidth: 64, frameHeight: 16, frameCount: 8, pivot: { x: 0, y: 0 }, fps: 10 },
  ui_special_button: { frameWidth: 64, frameHeight: 24, frameCount: 3, pivot: { x: 0, y: 0 }, fps: 10 },
  ui_question_panel: { frameWidth: 48, frameHeight: 48, frameCount: 1, pivot: { x: 0, y: 0 }, fps: 10 },
  ui_heart: { frameWidth: 16, frameHeight: 16, frameCount: 2, pivot: { x: 0, y: 0 }, fps: 10 },
  fx_special_byte_proj: { frameWidth: 24, frameHeight: 12, frameCount: 4, pivot: { x: 12, y: 6 }, fps: 10 },
  fx_special_byte_hit: { frameWidth: 64, frameHeight: 64, frameCount: 6, pivot: { x: 32, y: 32 }, fps: 10 },
  fx_hit_spark: { frameWidth: 32, frameHeight: 32, frameCount: 4, pivot: { x: 16, y: 16 }, fps: 10 },
  fx_smoke_puff: { frameWidth: 32, frameHeight: 32, frameCount: 4, pivot: { x: 16, y: 28 }, fps: 10 },
  fx_shockwave: { frameWidth: 64, frameHeight: 32, frameCount: 4, pivot: { x: 32, y: 18 }, fps: 10 },
}

export function validateSidecar(sidecar, sheetWidth = null, sheetHeight = null) {
  if (!sidecar || typeof sidecar !== 'object') {
    return { valid: false, reason: 'Sidecar is not an object' }
  }
  const { frameWidth, frameHeight, frameCount, pivot, animations } = sidecar
  if (!Number.isInteger(frameWidth) || frameWidth <= 0) {
    return { valid: false, reason: 'Invalid frameWidth' }
  }
  if (!Number.isInteger(frameHeight) || frameHeight <= 0) {
    return { valid: false, reason: 'Invalid frameHeight' }
  }
  if (!Number.isInteger(frameCount) || frameCount <= 0) {
    return { valid: false, reason: 'Invalid frameCount' }
  }
  if (pivot !== undefined) {
    if (
      !pivot ||
      !Number.isFinite(pivot.x) ||
      !Number.isFinite(pivot.y) ||
      pivot.x < 0 ||
      pivot.x > frameWidth ||
      pivot.y < 0 ||
      pivot.y > frameHeight
    ) {
      return { valid: false, reason: 'Pivot outside cell' }
    }
  }
  const maxWidth = Number.isInteger(sheetWidth) ? sheetWidth : frameWidth * frameCount
  if (Number.isInteger(sheetWidth) && frameWidth * frameCount > sheetWidth) {
    return { valid: false, reason: 'Frame strip exceeds image width' }
  }
  if (Number.isInteger(sheetHeight) && frameHeight > sheetHeight) {
    return { valid: false, reason: 'Frame height exceeds image height' }
  }
  if (animations !== undefined) {
    if (!animations || typeof animations !== 'object') {
      return { valid: false, reason: 'Invalid animations map' }
    }
    for (const [name, anim] of Object.entries(animations)) {
      if (!anim || !Number.isInteger(anim.start) || !Number.isInteger(anim.count) || anim.start < 0 || anim.count <= 0) {
        return { valid: false, reason: `Invalid animation entry: ${name}` }
      }
      if ((anim.start + anim.count) * frameWidth > maxWidth || anim.start + anim.count > frameCount) {
        return { valid: false, reason: `Animation ${name} exceeds strip bounds` }
      }
    }
  }
  return { valid: true, reason: null }
}

export function resolveAnimation(animations, requestedName, onFallback) {
  const keys = animations && typeof animations === 'object' ? Object.keys(animations) : []
  if (keys.length === 0) {
    return { name: 'idle', start: 0, count: 1, fellBack: requestedName !== 'idle' }
  }
  if (animations[requestedName]) {
    return { name: requestedName, ...animations[requestedName], fellBack: false }
  }
  if (animations.idle) {
    onFallback?.(requestedName, 'idle')
    return { name: 'idle', ...animations.idle, fellBack: true }
  }
  const first = keys[0]
  onFallback?.(requestedName, first)
  return { name: first, ...animations[first], fellBack: true }
}

export function createAnimPlayer(sprite, initialAnim = 'idle', { loop = true, onFallback } = {}) {
  const fps = Number.isFinite(sprite?.fps) && sprite.fps > 0 ? sprite.fps : 10
  const frameDuration = 1 / fps
  let currentLoop = loop
  let resolved = resolveAnimation(sprite?.animations, initialAnim, onFallback)
  let elapsed = 0
  let localFrame = 0
  let finished = false

  return {
    get animName() {
      return resolved.name
    },
    get frameIndex() {
      return resolved.start + localFrame
    },
    get localFrame() {
      return localFrame
    },
    get finished() {
      return finished
    },
    setAnimation(name, nextLoop = true) {
      if (name === resolved.name && currentLoop === nextLoop && !finished) return
      resolved = resolveAnimation(sprite?.animations, name, onFallback)
      currentLoop = nextLoop
      elapsed = 0
      localFrame = 0
      finished = false
    },
    reset() {
      elapsed = 0
      localFrame = 0
      finished = false
    },
    step(dtSec) {
      if (finished || resolved.count <= 1) return this.frameIndex
      elapsed += Math.max(0, dtSec)
      while (elapsed >= frameDuration) {
        elapsed -= frameDuration
        if (localFrame + 1 < resolved.count) {
          localFrame += 1
        } else if (currentLoop) {
          localFrame = 0
        } else {
          localFrame = resolved.count - 1
          finished = true
          break
        }
      }
      return this.frameIndex
    },
  }
}

export function createPlaceholderSprite(name, sidecarOverride = null) {
  const base = DEFAULT_SPRITE_SPECS[name] || {
    frameWidth: 64,
    frameHeight: 64,
    frameCount: 1,
    pivot: { x: 32, y: 60 },
    fps: 10,
  }
  const validOverride = sidecarOverride && validateSidecar(sidecarOverride).valid ? sidecarOverride : null
  const frameWidth = validOverride ? validOverride.frameWidth : base.frameWidth
  const frameHeight = validOverride ? validOverride.frameHeight : base.frameHeight
  const frameCount = validOverride ? validOverride.frameCount : base.frameCount
  const pivot = validOverride?.pivot || { x: Math.floor(frameWidth / 2), y: Math.max(0, frameHeight - 4) }
  const fps = validOverride?.fps || base.fps || 10
  const animations = validOverride?.animations || { idle: { start: 0, count: Math.min(frameCount, 4) } }
  const width = frameWidth * frameCount
  const height = frameHeight

  let image = null
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const fillColors = [W1_PALETTE.olive, W1_PALETTE.orange, W1_PALETTE.steel, W1_PALETTE.light_olive]
      for (let i = 0; i < frameCount; i++) {
        const fx = i * frameWidth
        const pad = 2
        const bw = Math.max(4, frameWidth - pad * 2)
        const bh = Math.max(4, frameHeight - pad * 2)
        ctx.fillStyle = W1_PALETTE.outline
        ctx.fillRect(fx + pad, pad, bw, bh)
        ctx.fillStyle = fillColors[i % fillColors.length]
        ctx.fillRect(fx + pad + 1, pad + 1, Math.max(1, bw - 2), Math.max(1, bh - 2))
      }
      image = canvas
    }
  }

  return {
    name,
    isPlaceholder: true,
    image,
    width,
    height,
    frameWidth,
    frameHeight,
    frameCount,
    pivot,
    fps,
    layoutStatus: 'PLACEHOLDER',
    animations,
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined') {
      reject(new Error('Image API unavailable'))
      return
    }
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`))
    img.src = src
  })
}

export async function loadWorldManifest(world = 'w1', fetchImpl = fetch) {
  const sprites = new Map()
  const textures = new Map()
  const warnings = []
  const warnedKeys = new Set()

  const warnOnce = (key, msg) => {
    if (warnedKeys.has(key)) return
    warnedKeys.add(key)
    warnings.push(msg)
  }

  let manifest
  try {
    const res = await fetchImpl(`/assets/manifest/${world}.json`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    manifest = await res.json()
  } catch (err) {
    warnOnce('manifest', `Manifest load failed (${err.message}); using placeholders`)
    for (const key of Object.keys(DEFAULT_SPRITE_SPECS)) {
      sprites.set(key, createPlaceholderSprite(key))
    }
    return {
      world,
      warnings,
      getSprite: (name) => sprites.get(name) || createPlaceholderSprite(name),
      getTexture: (name) => textures.get(name) || null,
      getWarnings: () => [...warnings],
    }
  }

  const assets = Array.isArray(manifest?.assets) ? manifest.assets : []
  await Promise.all(
    assets.map(async (entry) => {
      const fileStem = String(entry.path || '').split('/').pop().replace(/\.png$/i, '')
      if (!fileStem) return

      let sidecar = null
      if (entry.sidecar) {
        try {
          const scRes = await fetchImpl(`/assets/${entry.sidecar}`)
          if (!scRes.ok) throw new Error(`HTTP ${scRes.status}`)
          sidecar = await scRes.json()
        } catch (err) {
          warnOnce(`sc:${fileStem}`, `Sidecar invalid/missing for ${fileStem}: ${err.message}`)
          sprites.set(fileStem, createPlaceholderSprite(fileStem))
          return
        }
      }

      let img
      try {
        img = await loadImage(`/assets/${entry.path}`)
      } catch (err) {
        warnOnce(`img:${fileStem}`, `Image missing for ${fileStem}: ${err.message}`)
        sprites.set(fileStem, createPlaceholderSprite(fileStem, sidecar))
        return
      }

      if (!sidecar) {
        textures.set(fileStem, { name: fileStem, image: img, width: img.width, height: img.height })
        return
      }

      const check = validateSidecar(sidecar, img.width, img.height)
      if (!check.valid) {
        warnOnce(`val:${fileStem}`, `Invalid sidecar for ${fileStem}: ${check.reason}`)
        sprites.set(fileStem, createPlaceholderSprite(fileStem))
        return
      }

      sprites.set(fileStem, {
        name: fileStem,
        isPlaceholder: false,
        image: img,
        width: img.width,
        height: img.height,
        frameWidth: sidecar.frameWidth,
        frameHeight: sidecar.frameHeight,
        frameCount: sidecar.frameCount,
        pivot: sidecar.pivot || { x: Math.floor(sidecar.frameWidth / 2), y: sidecar.frameHeight },
        fps: sidecar.fps || 10,
        layoutStatus: sidecar.layoutStatus || 'declared',
        animations: sidecar.animations || { idle: { start: 0, count: sidecar.frameCount } },
      })
    })
  )

  return {
    world,
    warnings,
    getSprite: (name) => sprites.get(name) || createPlaceholderSprite(name),
    getTexture: (name) => textures.get(name) || null,
    getWarnings: () => [...warnings],
  }
}
