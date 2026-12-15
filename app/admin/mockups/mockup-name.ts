/**
 * Turns an uploaded file name into a readable mockup name:
 * "living-room_wall_01.jpg" -> "Living Room Wall 01".
 * Drops long number runs such as timestamps ("IMG_20240512_101010").
 * Returns "" when nothing readable is left.
 */
export function nameFromFile(fileName: string) {
  return fileName
    .replace(/\.[^.]+$/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/[\s\-_.()[\]]+/)
    .filter((word) => word && !/^\d{5,}$/.test(word))
    .filter((word) => !/^(img|image|photo|dsc|pxl|screenshot|copy)$/i.test(word))
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ")
    .slice(0, 60)
    .trim();
}
