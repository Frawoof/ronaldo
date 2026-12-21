export interface UserSettings {
  /** Múi giờ IANA, ví dụ "Asia/Ho_Chi_Minh" */
  timeZoneId: string
  dailyDigestEnabled: boolean

  /** 0–23, theo giờ địa phương */
  dailyDigestHour: number

  /** 0–59 */
  dailyDigestMinute: number
}
