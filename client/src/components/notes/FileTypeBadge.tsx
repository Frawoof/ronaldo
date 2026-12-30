import { fileExtension } from '../../utils/noteFiles'


const officeColors: Record<string, string> = {
  doc: '#2b6cb0', docx: '#2b6cb0',
  xls: '#1f7a45', xlsx: '#1f7a45', csv: '#1f7a45',
  ppt: '#c2410c', pptx: '#c2410c',
  pdf: '#b91c1c',
}


/** Ô vuông màu ghi loại file: Word xanh dương, Excel xanh lá, PowerPoint cam, PDF đỏ. */
export function FileTypeBadge({ name }: { name: string }) {
  const extension = fileExtension(name)

  return (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 place-items-center rounded-lg text-[0.625rem] font-bold uppercase text-white"
      style={{ backgroundColor: officeColors[extension] ?? '#64748b' }}
    >
      {extension.slice(0, 4)}
    </span>
  )
}
