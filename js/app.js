import { NutriplanAPI } from "./api.js";
import { FoodLog } from "./storage.js";
import { $, $$, escapeHTML, getMealId, getMealName, getMealImage, getMealCategory, getMealArea, getYoutubeId, formatNumber, showToast, normalizeNutrition, nutritionFromProduct } from "./utils.js";

class NutriPlanApp {
  constructor() {
    this.api = new NutriplanAPI();
    this.log = new FoodLog();
    this.page = $("#pageContent");
    this.cache = {categories:[], areas:[]};
    window.addEventListener("hashchange", () => this.route());
    this.route();
  }

  async route() {
    const hash = location.hash || "#/home";
    const [path, id] = hash.replace("#/","").split("/");
    $$(".side-nav a").forEach(a => a.classList.toggle("active", a.dataset.route === (path === "meal" ? "home" : path)));
    const titles = {
      home:["Meals & Recipes","Discover delicious and nutritious recipes tailored for you"],
      foodlog:["Food Log","Track your daily nutrition and food intake"],
      scanner:["Product Scanner","Search packaged foods by name or barcode"],
      meal:["Recipe Details","View full recipe information and nutrition facts"]
    };
    const meta = titles[path === "meal" ? "meal" : path] || titles.home;
    $("#pageTitle").textContent = meta[0];
    $("#pageSubtitle").textContent = meta[1];
    $("#logCount")?.remove();
    if (path === "meal" && id) return this.renderMeal(id);
    if (path === "foodlog") return this.renderFoodLog();
    if (path === "scanner") return this.renderScanner();
    return this.renderHome();
  }

  loading() {
    this.page.innerHTML = `<div class="page"><div class="loading"><div class="spinner"></div></div></div>`;
  }

  actionLoading() {
    if (document.getElementById("actionLoader")) return;
    document.body.insertAdjacentHTML("beforeend", `<div id="actionLoader" class="action-loader" aria-live="polite"><div class="action-loader-box"><span class="spinner"></span><span>Loading...</span></div></div>`);
  }

  async renderHome() {
    this.loading();
    try {
      const [meals,categories,areas] = await Promise.all([
        this.api.getMeals(), this.api.getCategories(), this.api.getAreas()
      ]);
      this.cache.categories = categories; this.cache.areas = areas;
      const cats = (categories || []).slice(0,12);
      this.page.innerHTML = `
      <div class="page">
        <section class="search-row">
          <div class="search-wrap"><i class="fa-solid fa-magnifying-glass"></i><input id="mealSearch" class="search-input" placeholder="Search recipes by name, ingredient, or cuisine..."></div>
          <div class="pills mt-3" id="areaPills">
            <button class="pill active" data-area="" data-reset="true">All Recipes</button>
            <button class="pill" data-area="Egyptian">Egyptian</button>
            <button class="pill" data-area="" data-reset="true">All Cuisines</button>
            ${(areas||[]).filter(a => String(a.strArea||a.name||a).toLowerCase() !== "egyptian").slice(0,10).map(a=>`<button class="pill" data-area="${escapeHTML(a.strArea||a.name||a)}">${escapeHTML(a.strArea||a.name||a)}</button>`).join("")}
          </div>
        </section>

        <section class="meal-types">
          <div class="section-head"><div><h2>Browse by Meal Type</h2><p>Find the perfect recipe for any time of day</p></div><a class="view-all" href="#/home">View All <i class="fa-solid fa-chevron-right ms-1"></i></a></div>
          <div class="type-grid">
            ${cats.map((c,i)=>{const name=c.strCategory||c.name||c; const icons=["fa-drumstick-bite","fa-drumstick-bite","fa-cake-candles","fa-drumstick-bite","fa-bowl-food","fa-bowl-food","fa-bacon","fa-fish","fa-seedling","fa-utensils","fa-leaf","fa-tree"];return `<button class="type-btn ${name.toLowerCase() === "beef" ? "beef-style" : ""}" data-cat="${escapeHTML(name)}"><span class="type-icon"><i class="fa-solid ${icons[i]||"fa-utensils"}"></i></span>${escapeHTML(name)}</button>`}).join("")}
          </div>
        </section>

        <section class="recipes-section">
          <div class="section-head">
            <div><h2>All Recipes</h2><p>Showing ${Math.min(25,meals.length)} recipes</p></div>
            <div class="view-controls" aria-label="Recipe view">
              <button id="gridViewBtn" class="view-toggle active" type="button" title="Grid view"><i class="fa-solid fa-table-cells-large"></i></button>
              <button id="listViewBtn" class="view-toggle" type="button" title="List view"><i class="fa-solid fa-list"></i></button>
            </div>
          </div>
          <div id="mealGrid" class="recipe-grid">${this.mealCards(meals.slice(0,25))}</div>
          <div id="mealEmpty" class="empty d-none"><i class="fa-regular fa-face-frown"></i><h4>No recipes found</h4><p>Try another search or filter.</p></div>
        </section>
      </div>`;
      this.homeMeals = meals.slice(0,25);

      $("#mealSearch").addEventListener("input", e => this.filterMeals(e.target.value));
      $$("#areaPills .pill").forEach(btn => btn.addEventListener("click", () => {
        $$("#areaPills .pill").forEach(x=>x.classList.remove("active")); btn.classList.add("active");
        this.activeArea = btn.dataset.area || "";
        if (btn.dataset.reset === "true") this.activeCategory = "";
        this.filterMeals();
      }));
      $$(".type-btn").forEach(btn => btn.addEventListener("click", () => {
        this.activeCategory = btn.dataset.cat || ""; this.filterMeals();
      }));

      const gridBtn = $("#gridViewBtn"), listBtn = $("#listViewBtn"), mealGrid = $("#mealGrid");
      const setView = mode => {
        const list = mode === "list";
        mealGrid.classList.toggle("list-view", list);
        gridBtn.classList.toggle("active", !list);
        listBtn.classList.toggle("active", list);
      };
      gridBtn.addEventListener("click", () => setView("grid"));
      listBtn.addEventListener("click", () => setView("list"));
    } catch (e) {
      console.error("NutriPlan Home Error:", e);
      this.page.innerHTML = `<div class="page"><div class="empty"><i class="fa-solid fa-triangle-exclamation"></i><h4>Could not load recipes</h4><p>Check your internet connection and try again.</p></div></div>`;
    }
  }

  options(list, valueKey, labelKey) {
    return (list || []).map(x => {
      const v = typeof x === "string" ? x : x[valueKey] || x.name;
      const l = typeof x === "string" ? x : x[labelKey] || x.name;
      return `<option value="${escapeHTML(v || "")}">${escapeHTML(l || "")}</option>`;
    }).join("");
  }

  mealCards(meals) {
    return meals.map(m => `
      <article class="recipe-card">
        <a href="#/meal/${encodeURIComponent(getMealId(m))}">
          <img class="recipe-image" src="${escapeHTML(getMealImage(m))}" alt="${escapeHTML(getMealName(m))}" loading="lazy">
          <div class="recipe-body">
            <div class="recipe-tags"><span class="recipe-tag"><i class="fa-solid fa-tag"></i>${escapeHTML(getMealCategory(m))}</span></div>
            <h3 class="recipe-title" title="${escapeHTML(getMealName(m))}">${escapeHTML(getMealName(m))}</h3>
            <p class="recipe-desc">${escapeHTML((m.strInstructions||m.instructions||"Delicious recipe prepared with fresh ingredients.").slice(0,120))}</p>
            <div class="recipe-foot"><span><i class="fa-solid fa-utensils"></i> ${escapeHTML(getMealCategory(m))}</span><span><i class="fa-solid fa-globe"></i> ${escapeHTML(getMealArea(m))}</span></div>
          </div>
        </a>
      </article>`).join("");
  }

  filterMeals(search = undefined) {
    const q = search === undefined ? ($("#mealSearch")?.value || "") : search;
    const cat = this.activeCategory || "";
    const area = this.activeArea || "";
    const filtered = (this.homeMeals || []).filter(m =>
      getMealName(m).toLowerCase().includes(q.toLowerCase()) &&
      (!cat || getMealCategory(m) === cat) &&
      (!area || getMealArea(m) === area)
    );
    const grid = $("#mealGrid");
    const wasList = grid.classList.contains("list-view");
    grid.innerHTML = this.mealCards(filtered);
    grid.classList.toggle("list-view", wasList);
    $("#mealEmpty").classList.toggle("d-none", filtered.length > 0);
  }

  async renderMeal(id) {
    this.loading();
    try {
      const meal = await this.api.getMeal(id);
      if (!meal) throw new Error("Meal not found");
      const n = normalizeNutrition(meal);
      const ingredients = [];
      for(let i=1;i<=20;i++){const ing=meal[`strIngredient${i}`], measure=meal[`strMeasure${i}`]; if(ing&&ing.trim()) ingredients.push(`${measure?measure.trim()+" ":""}${ing.trim()}`)}
      const youtube="4aZr5hZXP_s";
      this.page.innerHTML=`
      <div class="page">
        <div class="detail-page">
          <div class="detail-cover"><img src="${escapeHTML(getMealImage(meal))}" alt=""><div class="detail-cover-content">
            <span class="recipe-tag">${escapeHTML(getMealCategory(meal))}</span>
            <h2>${escapeHTML(getMealName(meal))}</h2>
            <div class="detail-meta"><span><i class="fa-regular fa-clock"></i> 30 min</span><span><i class="fa-solid fa-utensils"></i> 4 servings</span><span><i class="fa-solid fa-fire"></i> ${formatNumber(n.calories)} cal/serving</span></div>
          </div></div>
          <div class="detail-actions"><button id="logMealBtn" class="btn-main"><i class="fa-solid fa-book-medical me-1"></i> Log This Meal</button></div>
          <div class="detail-layout">
            <div class="detail-main">
              <div class="detail-box"><h3><i class="fa-solid fa-list-check me-2" style="color:var(--green)"></i>Ingredients <span class="float-end text-muted" style="font-size:8px">${ingredients.length} items</span></h3>
                <div class="ingredient-grid">${ingredients.map(i=>`<div class="ingredient"><input type="checkbox" class="me-1"> ${escapeHTML(i)}</div>`).join("")}</div>
              </div>
              <div class="detail-box"><h3><i class="fa-solid fa-list-ol me-2" style="color:var(--green)"></i>Instructions</h3>
                <p class="instructions mb-0">${escapeHTML(meal.strInstructions||"No instructions available.")}</p>
              </div>
              ${youtube?`<div class="detail-box"><h3><i class="fa-brands fa-youtube me-2 text-danger"></i>Preparation Video</h3><div class="video-wrap"><iframe src="https://www.youtube.com/embed/${youtube}" allowfullscreen></iframe></div></div>`:""}
            </div>
            <aside class="detail-side">
              <div class="nutrition-box"><h3><i class="fa-solid fa-chart-pie me-2" style="color:var(--green)"></i>Nutrition Facts</h3><small style="font-size:8px;color:#8a95a3">Per serving</small>
                <div class="calorie-big"><small>Calories per serving</small><strong>${formatNumber(n.calories)}</strong><span>Total: ${formatNumber(n.calories)} Cal</span></div>
                ${this.nbar("Protein",n.protein,"g")} ${this.nbar("Carbs",n.carbs,"g")} ${this.nbar("Fat",n.fat,"g")} ${this.nbar("Fiber",n.fiber,"g")}
              </div>
              <div class="detail-box mt-3"><h3>Recipe Source</h3><a href="${escapeHTML(meal.strSource||"#")}" target="_blank" class="view-all">View Original Recipe <i class="fa-solid fa-arrow-up-right-from-square"></i></a></div>
            </aside>
          </div>
        </div>
      </div>`;
      $("#logMealBtn").addEventListener("click",()=>{this.log.add({type:"meal",name:getMealName(meal),image:getMealImage(meal),...n});showToast(`${getMealName(meal)} added to Food Log`)});
    } catch(e){this.page.innerHTML=`<div class="page"><div class="empty"><i class="fa-solid fa-triangle-exclamation"></i><h4>Meal details could not be loaded</h4></div></div>`}
  }

  nbar(label,value,unit){return `<div class="nbar"><div class="nbar-head"><span>${label}</span><b>${formatNumber(value)}${unit}</b></div><div class="nbar-track"><div class="nbar-fill" style="width:${Math.min(100,Math.max(8,Number(value)||0))}%"></div></div></div>`}

  nutriBox(label,value,unit) {
    return `<div class="nutri-box"><strong>${formatNumber(value)}</strong><span>${unit} ${label}</span></div>`;
  }

  renderFoodLog() {
    const totals=this.log.totals(), t=this.log.targets, entries=this.log.getByDate();
    const pct=(v,target)=>target?Math.min(100,Math.round(v/target*100)):0;
    const date=new Date();
    this.page.innerHTML=`
    <div class="page"><div class="log-page">
      <section class="log-banner"><div><h2><i class="fa-solid fa-calculator me-2"></i>Daily Food Log</h2><p>Track and monitor your daily nutrition intake</p></div><div class="today"><small>Today</small><b>${date.toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"})}</b></div></section>
      <section class="log-panel"><h3><i class="fa-solid fa-fire text-warning me-2"></i>Today's Nutrition</h3>
        <div class="metric-grid">
          ${this.metric("Calories",totals.calories,t.calories,"kcal",pct(totals.calories,t.calories))}${this.metric("Protein",totals.protein,t.protein,"g",pct(totals.protein,t.protein))}${this.metric("Carbs",totals.carbs,t.carbs,"g",pct(totals.carbs,t.carbs))}${this.metric("Fat",totals.fat,t.fat,"g",pct(totals.fat,t.fat))}
        </div>
        <hr style="border:0;border-top:1px solid #eef1f3;margin:14px 0">
        <div style="font-size:9px;color:#334155;margin-bottom:5px">Logged Items (${entries.length})</div>
        ${entries.length?entries.map(e=>this.logItem(e)).join(""):`<div class="empty py-4"><i class="fa-solid fa-utensils"></i><h4>No food logged today</h4><p>Start tracking your nutrition by logging meals or scanning products</p><div class="d-flex justify-content-center gap-2"><a href="#/home" class="btn-main">＋ Browse Recipes</a><a href="#/scanner" class="btn-blue">▥ Scan Product</a></div></div>`}
      </section>
      <section class="log-panel"><h3><i class="fa-regular fa-calendar text-primary me-2"></i>Weekly Overview</h3><div class="weekly">${this.weekDays()}</div></section>
      <div class="summary-grid"><div class="summary"><small>Weekly Average</small><b>${formatNumber(totals.calories)} kcal</b></div><div class="summary"><small>Total Items This Week</small><b>${this.log.count()} items</b></div><div class="summary"><small>Days On Goal</small><b>0 / 7</b></div></div>
    </div></div>`;
  }

  metric(label,value,target,unit,percent){return `<div class="metric"><div class="metric-top"><span>${label}</span><span>${percent}%</span></div><div class="metric-track"><div class="metric-fill" style="width:${percent}%"></div></div><div class="metric-val">${formatNumber(value)} ${unit}</div><div class="metric-target">/ ${formatNumber(target)} ${unit}</div></div>`}
  weekDays(){const d=new Date(), out=[]; for(let i=6;i>=0;i--){const x=new Date(d);x.setDate(d.getDate()-i);out.push(`<div class="day ${i===0?"active":""}">${x.toLocaleDateString("en-US",{weekday:"short"})}<b>${x.getDate()}</b><small>0 kcal</small></div>`)} return out.join("")}

  async renderScanner() {
    this.page.innerHTML=`
    <div class="page"><div class="scanner-page">
      <section class="scanner-banner">
        <h2><i class="fa-solid fa-barcode me-2"></i>Product Search &amp; Barcode Scanner</h2>
        <p>Search for packaged food products to view nutrition information</p>
        <div class="scanner-line"><input id="productSearch" placeholder="Search by product name (e.g., Cheerios, Nutella, Coca-Cola...)"><button id="productBtn" class="btn-light-custom">Search</button></div>
        <div class="scanner-or">or</div>
        <div class="scanner-line"><input id="barcodeInput" placeholder="Enter barcode number (e.g., 7613034626844)"><button id="barcodeBtn" class="btn-orange"><i class="fa-solid fa-magnifying-glass me-1"></i>Lookup</button></div>
      </section>
      <div class="filter-label">Filter by Nutri-Score: <span class="grade-pills d-inline-flex ms-2">
        <button class="grade all" data-grade="">All</button><button class="grade a" data-grade="A">A</button><button class="grade b" data-grade="B">B</button><button class="grade c" data-grade="C">C</button><button class="grade d" data-grade="D">D</button><button class="grade e" data-grade="E">E</button>
      </span></div>
      <div class="section-head"><div><h2>Browse by Category</h2></div></div>
      <div class="pills mb-3"><button class="pill active">Breakfast Cereals</button><button class="pill">Beverages</button><button class="pill">Snacks</button><button class="pill">Dairy Products</button><button class="pill">Fruits</button><button class="pill">Vegetables</button><button class="pill">Breads</button><button class="pill">Meats</button></div>
      <div id="productResults"><div class="empty"><i class="fa-solid fa-box-open"></i><h4>No products to display</h4><p>Search for a product or browse by category</p></div></div>
    </div></div>`;
    $("#productBtn").addEventListener("click",()=>this.searchProduct($("#productSearch").value.trim()));
    $("#barcodeBtn").addEventListener("click",()=>this.searchProduct($("#barcodeInput").value.trim()));
    $("#productSearch").addEventListener("keydown",e=>{if(e.key==="Enter")this.searchProduct(e.target.value.trim())});
    $("#barcodeInput").addEventListener("keydown",e=>{if(e.key==="Enter")this.searchProduct(e.target.value.trim())});
    $$(".grade").forEach(b=>b.addEventListener("click",()=>{this.productGrade=b.dataset.grade||"";this.applyProductFilter()}));
  }

  async searchProduct(term) {
    if (!term) return showToast("Enter a product name or barcode","warning");
    this.actionLoading();
    $("#productResults").innerHTML = `<div class="loading col-12"><div class="spinner"></div></div>`;
    try {
      let products;
      if (/^\d{8,14}$/.test(term)) {
        const p = await this.api.getProductByBarcode(term);
        products = p ? [p] : [];
      } else {
        products = await this.api.searchProducts(term);
      }
      this.products = products;
      this.applyProductFilter();
    } catch (_) {
      $("#productResults").innerHTML = `<div class="empty col-12"><i class="fa-solid fa-triangle-exclamation"></i><h4>Search failed</h4><p>Please try another product or barcode.</p></div>`;
    } finally {
      setTimeout(()=>document.getElementById("actionLoader")?.remove(), 250);
    }
  }

  applyProductFilter() {
    const grade=this.productGrade||"";
    const products=(this.products||[]).filter(p=>!grade||(p.nutriscore_grade||p.nutrition_grade_fr||"").toUpperCase()===grade);
    $("#productResults").innerHTML=products.length?`<div class="product-grid">${products.map(p=>this.productCard(p)).join("")}</div>`:`<div class="empty"><i class="fa-solid fa-box-open"></i><h4>No products to display</h4><p>Search for a product or browse by category</p></div>`;
    $$(".add-product").forEach(btn=>btn.addEventListener("click",()=>{
      const p=this.products.find(x=>String(x.code||x.id)===btn.dataset.id);
      const n=nutritionFromProduct(p||{});
      this.actionLoading();
      setTimeout(()=>{
        this.log.add({type:"product",name:p.product_name||p.productName||"Product",image:p.image_front_small_url||p.image_url,...n});
        document.getElementById("actionLoader")?.remove();
        showToast(`${p.product_name||"Product"} added to Food Log`);
      }, 350);
    }));
  }
  productCard(p) {
    const n=nutritionFromProduct(p),grade=(p.nutriscore_grade||p.nutrition_grade_fr||"?").toUpperCase(),id=p.code||p.id||Math.random(),image=p.image_front_url||p.image_front_small_url||p.image_url||"";
    return `<article class="product-card"><img class="product-image" src="${escapeHTML(image)}" alt="${escapeHTML(p.product_name||"Product")}"><div class="product-body"><div class="d-flex justify-content-between gap-2"><h4 class="product-name">${escapeHTML(p.product_name||p.productName||"Unnamed product")}</h4><div class="nutri-grade">${escapeHTML(grade)}</div></div><div class="product-brand">${escapeHTML(p.brands||p.brand_owner||"Food product")}</div><div class="product-macros"><div class="pm"><b>${formatNumber(n.calories)}</b><span>kcal</span></div><div class="pm"><b>${formatNumber(n.protein)}g</b><span>protein</span></div><div class="pm"><b>${formatNumber(n.carbs)}g</b><span>carbs</span></div><div class="pm"><b>${formatNumber(n.fat)}g</b><span>fat</span></div></div><button class="btn-main w-100 add-product" data-id="${escapeHTML(id)}">＋ Add to Food Log</button></div></article>`;
  }
}

new NutriPlanApp();