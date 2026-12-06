/**
 * 珐琅板的颜色（= heatmap.css 的 --plate-*，tests/heatmap.test.js 保证两边一致）。
 * 热力图、月章、分享海报和 GitHub 主页图（深色版）共用这套颜色。
 */
export const PLATE = {
  plate: '#141f4d', // 板面，和徽章的 midnight 同色
  sunk: '#0d1538', // 凹点：没有活动的日子，也是混色的另一端
  frame: 'rgba(160, 152, 138, 0.42)', // 锡色外框
  frameInner: 'rgba(160, 152, 138, 0.22)', // 内框线、板上的分隔线
  ink: '#f3ead6', // 标题、数字、年份
  sub: '#9aa3c4', // 统计行
  month: '#b8a982', // 沙金色月份
  dim: '#8d96b8', // 星期、图例文字
  name: '#e6dcc4', // 图例里的工具名
  ring: '#d9bf86', // 解锁日的金边
  outline: 'rgba(184, 169, 130, 0.16)', // 未来日和占位格的淡轮廓
};
/** 板上凹点的颜色：没有活动的日子，也是混色的另一端。 */
export const SUNK = PLATE.sunk;

/** 象牙珐琅板：GitHub 主页图的浅色版。字是午夜蓝，月份和金边比深色版深一点，浅底上才看得清。 */
export const IVORY = {
  plate: '#f7f2e7',
  sunk: '#e5ddcc',
  frame: 'rgba(122, 98, 58, 0.5)',
  frameInner: 'rgba(122, 98, 58, 0.22)',
  ink: PLATE.plate,
  sub: '#4f5a78',
  month: '#8c6d34',
  dim: '#6a7291',
  name: '#27305a',
  ring: '#b3812c',
  outline: 'rgba(122, 98, 58, 0.24)',
};
/** 等级 0–4 → 混色比例：越大越接近品牌色。 */
export const STEP = [0, 0.38, 0.58, 0.8, 1];

const rgbOf = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** 某个工具在某个等级的珐琅色：品牌色和凹点色按 STEP 混合。等级 4 就是品牌色，0 是凹点色。base：换一块板时换成它的凹点色。 */
export function enamelColor(hex, level, base = SUNK) {
  const a = rgbOf(hex);
  const b = rgbOf(base);
  const k = STEP[level] ?? 0;
  return `rgb(${a.map((v, i) => Math.round(v * k + b[i] * (1 - k))).join(', ')})`;
}
