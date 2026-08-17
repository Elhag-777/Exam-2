const CUSTOM_API = "https://nutriplan-api.vercel.app";

export class NutriplanAPI {
  async request(url, options = {}) {
    const res = await fetch(url, options);
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    return res.json();
  }

  async custom(path) {
    return this.request(`${CUSTOM_API}${path}`);
  }

  async getMeals({ category = "", area = "", search = "" } = {}) {
    // Try the exam API first. The fallback keeps the project usable if the exam API is unavailable.
    try {
      let path = "/api/meals";
      const q = new URLSearchParams();
      if (category) q.set("category", category);
      if (area) q.set("area", area);
      if (search) q.set("search", search);
      if ([...q].length) path += `?${q}`;
      const data = await this.custom(path);
      const meals = data.meals || data.data || data;
      if (Array.isArray(meals) && meals.length) return meals;
    } catch (_) {}

    let url = "https://www.themealdb.com/api/json/v1/1/";
    if (search) url += `search.php?s=${encodeURIComponent(search)}`;
    else if (category) url += `filter.php?c=${encodeURIComponent(category)}`;
    else if (area) url += `filter.php?a=${encodeURIComponent(area)}`;
    else url += "search.php?s=";
    const data = await this.request(url);
    return data.meals || [];
  }

  async getMeal(id) {
    try {
      const data = await this.custom(`/api/meals/${encodeURIComponent(id)}`);
      const meal = data.meal || data.data || data;
      if (meal && (meal.idMeal || meal.id || meal.strMeal)) return meal;
    } catch (_) {}
    const data = await this.request(`https://www.themealdb.com/api/json/v1/1/lookup.php?i=${encodeURIComponent(id)}`);
    return data.meals?.[0] || null;
  }

  async getCategories() {
    try {
      const data = await this.custom("/api/categories");
      const list = data.categories || data.data || data;
      if (Array.isArray(list) && list.length) return list;
    } catch (_) {}
    const data = await this.request("https://www.themealdb.com/api/json/v1/1/list.php?c=list");
    return data.categories || data.meals || [];
  }

  async getAreas() {
    try {
      const data = await this.custom("/api/areas");
      const list = data.areas || data.data || data;
      if (Array.isArray(list) && list.length) return list;
    } catch (_) {}
    const data = await this.request("https://www.themealdb.com/api/json/v1/1/list.php?a=list");
    return data.meals || data.areas || [];
  }

  async searchProducts(term) {
    try {
      const data = await this.custom(`/api/products/search?query=${encodeURIComponent(term)}`);
      const list = data.products || data.data || data;
      if (Array.isArray(list) && list.length) return list;
    } catch (_) {}
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(term)}&search_simple=1&action=process&json=1&page_size=24`;
    const data = await this.request(url);
    return (data.products || []).filter(p => p.product_name);
  }

  async getProductByBarcode(code) {
    try {
      const data = await this.custom(`/api/products/${encodeURIComponent(code)}`);
      const p = data.product || data.data || data;
      if (p && (p.code || p.product_name || p.productName)) return p;
    } catch (_) {}
    const data = await this.request(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`);
    return data.status === 1 ? data.product : null;
  }
}