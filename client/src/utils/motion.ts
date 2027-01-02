/** Người dùng bật "giảm chuyển động" trong máy thì bỏ qua các hiệu ứng. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
