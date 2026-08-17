export const $ = (selector, parent = document) => parent.querySelector(selector);
export const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

export function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
  }[c]));
}

export function getMealId(meal) {
  return meal.idMeal || meal.id || meal.mealId;
}

export function getMealName(meal) {
  return meal.strMeal || meal.name || meal.mealName || "Unnamed Meal";
}

export function getMealImage(meal) {
  return meal.strMealThumb || meal.image || meal.thumbnail || "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80";
}

export function getMealCategory(meal) {
  return meal.strCategory || meal.category || "Meal";
}

export function getMealArea(meal) {
  return meal.strArea || meal.area || "International";
}

export function getYoutubeId(url = "") {
  const match = String(url).match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/);
  return match ? match[1] : "";
}

export function formatNumber(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return "0";
  return Number.isInteger(x) ? String(x) : x.toFixed(1);
}

export function todayKey() {
  return new Date().toISOString().slice(0,10);
}

export function showToast(message, type = "success") {
  const container = $("#toastContainer");
  const el = document.createElement("div");
  el.className = `toast align-items-center border-0 text-bg-${type}`;
  el.setAttribute("role","alert");
  el.innerHTML = `<div class="d-flex"><div class="toast-body">${escapeHTML(message)}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
  container.appendChild(el);
  const toast = new bootstrap.Toast(el, {delay:2600});
  toast.show();
  el.addEventListener("hidden.bs.toast", () => el.remove());
}

export function normalizeNutrition(meal) {
  const n = meal.nutrition || meal.nutrients || meal.nutritionalInfo || {};
  const pick = (...keys) => {
    for (const k of keys) if (n[k] != null) return Number(n[k]) || 0;
    return 0;
  };
  const direct = {
    calories: pick("calories","kcal","energy"),
    protein: pick("protein","proteins"),
    carbs: pick("carbs","carbohydrates","carbohydrate"),
    fat: pick("fat","fats","total_fat"),
    fiber: pick("fiber","dietary_fiber")
  };
  if (direct.calories || direct.protein || direct.carbs || direct.fat) return direct;
  return estimateNutrition(meal);
}

export function estimateNutrition(meal) {
  const text = `${meal.strMeal || ""} ${(meal.strInstructions || "")}`.toLowerCase();
  let calories = 420, protein = 24, carbs = 42, fat = 16, fiber = 5;
  const rules = [
    [/chicken|turkey/, 480, 38, 32, 15, 5],
    [/beef|steak|meat/, 560, 36, 28, 26, 4],
    [/fish|salmon|tuna|seafood|shrimp|prawn/, 430, 35, 28, 17, 4],
    [/pasta|spaghetti|lasagne|lasagna/, 520, 20, 72, 15, 6],
    [/rice|biryani|risotto/, 510, 18, 76, 13, 5],
    [/salad|vegetable|veggie/, 280, 10, 34, 11, 9],
    [/cake|dessert|chocolate|brownie/, 540, 7, 68, 26, 3],
    [/egg|omelette|omelet/, 390, 23, 18, 23, 3],
  ];
  for (const [regex,c,p,cb,f,fi] of rules) {
    if (regex.test(text)) { calories=c; protein=p; carbs=cb; fat=f; fiber=fi; break; }
  }
  return {calories,protein,carbs,fat,fiber};
}

export function nutritionFromProduct(product = {}) {
  const n = product.nutriments || product.nutrition || product.nutrients || {};
  const val = (...keys) => {
    for (const k of keys) if (n[k] != null) return Number(n[k]) || 0;
    return 0;
  };
  return {
    calories: val("energy-kcal_100g","energy-kcal","calories"),
    protein: val("proteins_100g","protein"),
    carbs: val("carbohydrates_100g","carbohydrates","carbs"),
    fat: val("fat_100g","fat"),
    fiber: val("fiber_100g","fiber")
  };
}