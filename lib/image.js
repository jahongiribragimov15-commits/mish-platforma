// Расмни кичрайтириб, data URL'га айлантириш.
export function fileToDataUrl(file, maxW = 1000, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, maxW / Math.max(img.width || maxW, img.height || maxW))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round((img.width || maxW) * scale))
        canvas.height = Math.max(1, Math.round((img.height || maxW) * scale))
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
        try { resolve(canvas.toDataURL('image/jpeg', quality)) } catch { resolve(reader.result) }
      }
      img.onerror = reject
      img.src = reader.result
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
