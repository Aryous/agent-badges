import { sampleYear, bindYear } from '../yearbook/afterglow/data.js';
import { terrain, daylight } from '../yearbook/alpine/terrain.js';
import { proof } from '../yearbook/alpine/landscape.js';

// 邀请函和翻开的示例年册共享同一个虚构年份。
export async function drawSample(canvas) {
  const book = bindYear(await sampleYear(), true);
  proof(canvas, terrain(book, daylight(book.hours)));
}
