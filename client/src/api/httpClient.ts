// Hàm gọi API dùng chung cho cả app.
// - Gửi kèm cookie đăng nhập (cùng domain nên trình duyệt tự gửi).
// - Gửi header X-Requested-With để vượt qua lớp chống CSRF của backend.
// - Đổi lỗi HTTP thành ApiError có thông báo tiếng Việt.


export class ApiError extends Error {
  readonly status: number

  /** Lỗi theo từng trường, ví dụ { title: ['Tên deadline không được để trống.'] } */
  readonly fieldErrors: Record<string, string[]>

  constructor(status: number, message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message)

    this.status = status
    this.fieldErrors = fieldErrors
  }
}


/** Chưa đăng nhập hoặc phiên đã hết hạn. */
export class UnauthorizedError extends ApiError {
  constructor() {
    super(401, 'Bạn cần đăng nhập lại.')
  }
}


type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'


export async function request<TResponse>(
  method: HttpMethod,
  path: string,
  body?: unknown,
): Promise<TResponse> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'fetch',
  }

  // File thì gửi nguyên nội dung, còn lại gửi dạng JSON
  const isFile = body instanceof Blob

  if (body !== undefined) {
    headers['Content-Type'] = isFile ? 'application/octet-stream' : 'application/json'
  }


  let response: Response

  try {
    response = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? undefined : isFile ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.')
  }


  if (response.status === 401) {
    throw new UnauthorizedError()
  }

  if (!response.ok) {
    throw await toApiError(response)
  }

  if (response.status === 204) {
    return undefined as TResponse
  }

  return (await response.json()) as TResponse
}


async function toApiError(response: Response): Promise<ApiError> {
  const fallbackMessages: Record<number, string> = {
    404: 'Không tìm thấy deadline này (có thể đã bị xóa).',
    429: 'Bạn thao tác quá nhanh, đợi một chút rồi thử lại.',
  }

  const fallbackMessage = fallbackMessages[response.status] ?? 'Có lỗi xảy ra, thử lại sau.'

  try {
    // Backend trả lỗi kiểm tra dữ liệu theo chuẩn ProblemDetails: { title, errors: {...} }
    const problem = (await response.json()) as { errors?: Record<string, string[]> }
    const fieldErrors = problem.errors ?? {}
    const firstFieldError = Object.values(fieldErrors)[0]?.[0]

    return new ApiError(response.status, firstFieldError ?? fallbackMessage, fieldErrors)
  } catch {
    return new ApiError(response.status, fallbackMessage)
  }
}
