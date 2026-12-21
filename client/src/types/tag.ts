export interface Tag {
  id: string
  name: string

  /** "#rrggbb" */
  color: string
}


export interface SaveTagInput {
  name: string
  color: string
}
