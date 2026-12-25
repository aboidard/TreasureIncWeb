/** Browser side: makes the picture chosen by the admin fit for the news (the engine takes 600 KB, PNG or JPEG). */

export const MAX_IMAGE_BYTES = 600 * 1024
const MAX_WIDTH = 1024
const MAX_HEIGHT = 2048

const toBlob = (canvas, type, quality) => new Promise(resolve => canvas.toBlob(resolve, type, quality))

function draw(picture, scale, background) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (background) {
        // a JPEG has no transparency
        context.fillStyle = background
        context.fillRect(0, 0, canvas.width, canvas.height)
    }
    context.imageSmoothingQuality = 'high'
    context.drawImage(picture, 0, 0, canvas.width, canvas.height)
    return canvas
}

async function load(file) {
    const url = URL.createObjectURL(file)
    try {
        const picture = new Image()
        picture.src = url
        await picture.decode()
        return picture
    } catch {
        throw new Error("Ce fichier n'est pas une image lisible.")
    } finally {
        URL.revokeObjectURL(url)
    }
}

/**
 * A PNG or JPEG of 1024 px of width at most and under 600 KB: the file itself when it already is, otherwise drawn
 * again as a PNG, or as a JPEG when the PNG is too heavy.
 */
export async function prepareImage(file) {
    const picture = await load(file)
    const scale = Math.min(1, MAX_WIDTH / picture.naturalWidth, MAX_HEIGHT / picture.naturalHeight)
    if (scale === 1 && file.size <= MAX_IMAGE_BYTES && ['image/png', 'image/jpeg'].includes(file.type)) return file
    if (file.type !== 'image/jpeg') {
        const png = await toBlob(draw(picture, scale), 'image/png')
        if (png && png.size <= MAX_IMAGE_BYTES) return png
    }
    for (const smaller of [1, 0.75, 0.5]) {
        const canvas = draw(picture, scale * smaller, '#21a7e3')
        for (const quality of [0.9, 0.8, 0.65]) {
            const jpeg = await toBlob(canvas, 'image/jpeg', quality)
            if (jpeg && jpeg.size <= MAX_IMAGE_BYTES) return jpeg
        }
    }
    throw new Error("L'image reste trop lourde (600 Ko au plus), même réduite.")
}

/** The bytes of a blob in base64. */
export function toBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '')
        reader.onerror = () => reject(new Error("L'image n'a pas pu être lue."))
        reader.readAsDataURL(blob)
    })
}
