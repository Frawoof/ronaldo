/**
 * Pháo giấy vẽ bằng canvas, không cần thư viện.
 * Mỗi lần bắn tạo một canvas phủ toàn màn hình, tự xóa khi giấy rơi hết.
 */

interface ConfettiPiece {
  x: number
  y: number
  velocityX: number
  velocityY: number
  rotation: number
  rotationSpeed: number
  width: number
  height: number
  color: string
  shape: 'rect' | 'circle' | 'star'
  lifeMs: number
  wobble: number
}


export interface ConfettiBurst {
  /** Điểm bắn, tính theo tỉ lệ màn hình (0 → 1) */
  originX: number
  originY: number

  /** Hướng bắn, độ (0 = sang phải, -90 = lên trên) */
  angle: number
  spread: number
  count: number
  speed: number
}


const palette = ['#e8b931', '#ffd75e', '#f97316', '#f43f5e', '#ec4899', '#a855f7', '#3b82f6', '#22c55e', '#06b6d4']

const gravity = 0.32

const dragFactor = 0.985

const maxLifeMs = 3200


function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}


function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min)
}


function createPieces(burst: ConfettiBurst, width: number, height: number): ConfettiPiece[] {
  const shapes: ConfettiPiece['shape'][] = ['rect', 'rect', 'circle', 'star']

  return Array.from({ length: burst.count }, () => {
    const angleRadians = ((burst.angle + randomBetween(-burst.spread / 2, burst.spread / 2)) * Math.PI) / 180
    const speed = burst.speed * randomBetween(0.55, 1.15)

    return {
      x: burst.originX * width,
      y: burst.originY * height,
      velocityX: Math.cos(angleRadians) * speed,
      velocityY: Math.sin(angleRadians) * speed,
      rotation: randomBetween(0, Math.PI * 2),
      rotationSpeed: randomBetween(-0.25, 0.25),
      width: randomBetween(7, 13),
      height: randomBetween(4, 8),
      color: palette[Math.floor(Math.random() * palette.length)],
      shape: shapes[Math.floor(Math.random() * shapes.length)],
      lifeMs: randomBetween(maxLifeMs * 0.6, maxLifeMs),
      wobble: randomBetween(0, Math.PI * 2),
    }
  })
}


function drawStar(context: CanvasRenderingContext2D, radius: number) {
  context.beginPath()

  for (let point = 0; point < 10; point++) {
    const pointRadius = point % 2 === 0 ? radius : radius * 0.45
    const pointAngle = (point * Math.PI) / 5 - Math.PI / 2

    context.lineTo(Math.cos(pointAngle) * pointRadius, Math.sin(pointAngle) * pointRadius)
  }

  context.closePath()
  context.fill()
}


function drawPiece(context: CanvasRenderingContext2D, piece: ConfettiPiece, opacity: number) {
  context.save()
  context.globalAlpha = opacity
  context.translate(piece.x, piece.y)
  context.rotate(piece.rotation)

  // Lật lật như giấy thật: co chiều ngang theo nhịp
  context.scale(Math.cos(piece.wobble), 1)
  context.fillStyle = piece.color

  if (piece.shape === 'circle') {
    context.beginPath()
    context.arc(0, 0, piece.height * 0.7, 0, Math.PI * 2)
    context.fill()
  } else if (piece.shape === 'star') {
    drawStar(context, piece.width * 0.7)
  } else {
    context.fillRect(-piece.width / 2, -piece.height / 2, piece.width, piece.height)
  }

  context.restore()
}


/** Bắn một hoặc nhiều chùm pháo giấy cùng lúc. */
export function launchConfetti(bursts: ConfettiBurst[]) {
  if (prefersReducedMotion() || typeof document === 'undefined') {
    return
  }

  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')

  if (!context) {
    return
  }

  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
  const width = window.innerWidth
  const height = window.innerHeight

  canvas.width = width * pixelRatio
  canvas.height = height * pixelRatio
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:60'
  context.scale(pixelRatio, pixelRatio)
  document.body.appendChild(canvas)

  let pieces = bursts.flatMap((burst) => createPieces(burst, width, height))
  let lastTime = performance.now()


  const step = (time: number) => {
    // Chuẩn hóa theo 60 khung hình/giây để máy nhanh hay chậm đều rơi như nhau
    const elapsedMs = Math.min(time - lastTime, 50)
    const frameFactor = elapsedMs / (1000 / 60)
    lastTime = time

    context.clearRect(0, 0, width, height)

    pieces = pieces.filter((piece) => piece.lifeMs > 0 && piece.y < height + 40)

    for (const piece of pieces) {
      piece.velocityX *= dragFactor ** frameFactor
      piece.velocityY = piece.velocityY * dragFactor ** frameFactor + gravity * frameFactor
      piece.x += piece.velocityX * frameFactor
      piece.y += piece.velocityY * frameFactor
      piece.rotation += piece.rotationSpeed * frameFactor
      piece.wobble += 0.12 * frameFactor
      piece.lifeMs -= elapsedMs

      // Mờ dần trong 600ms cuối
      drawPiece(context, piece, Math.min(1, piece.lifeMs / 600))
    }

    if (pieces.length > 0) {
      requestAnimationFrame(step)
    } else {
      canvas.remove()
    }
  }

  requestAnimationFrame(step)
}


/** Màn ăn mừng hoàn thành: bắn từ hai góc dưới và nổ giữa màn hình. */
export function celebrateCompletion() {
  const isNarrow = window.innerWidth < 640
  const sideCount = isNarrow ? 70 : 110

  launchConfetti([
    { originX: 0, originY: 1, angle: -60, spread: 40, count: sideCount, speed: isNarrow ? 22 : 30 },
    { originX: 1, originY: 1, angle: -120, spread: 40, count: sideCount, speed: isNarrow ? 22 : 30 },
    { originX: 0.5, originY: 0.45, angle: -90, spread: 360, count: isNarrow ? 60 : 90, speed: 14 },
  ])

  // Đợt thứ hai rơi từ trên xuống cho "tưng bừng"
  window.setTimeout(() => {
    launchConfetti([
      { originX: 0.25, originY: -0.05, angle: 90, spread: 70, count: isNarrow ? 30 : 50, speed: 6 },
      { originX: 0.75, originY: -0.05, angle: 90, spread: 70, count: isNarrow ? 30 : 50, speed: 6 },
    ])
  }, 350)
}


/** Chùm nhỏ khi thêm deadline mới. */
export function celebrateNewItem() {
  launchConfetti([{ originX: 0.5, originY: 0.25, angle: -90, spread: 120, count: 40, speed: 11 }])
}
