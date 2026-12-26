// 商业模式固定：10 元 = 100 积分，30 元 = 350，50 元 = 600（预留），299 元永久订阅。
// 新建模板默认 20 积分；模板按组定价，后台可逐模板自定义解锁所需积分。
export const TEMPLATE_POINTS = 20;
export const PLANS = [
  { id: "p100", name: "入门积分包", price: 10, priceCents: 1000, points: 100, forever: false },
  { id: "p350", name: "进阶积分包", price: 30, priceCents: 3000, points: 350, forever: false },
  { id: "p600", name: "专业积分包", price: 50, priceCents: 5000, points: 600, forever: false },
  { id: "forever", name: "永久订阅", price: 299, priceCents: 29900, points: 0, forever: true },
];

export function findPlan(id) {
  return PLANS.find((p) => p.id === id) || null;
}

export function publicPlans() {
  return PLANS.map(({ priceCents, ...p }) => p);
}
