import { NutriplanAPI } from "./api.js";
import { FoodLog } from "./storage.js";

import {
  $,
  $$,
  escapeHTML,
  getMealId,
  getMealName,
  getMealImage,
  getMealCategory,
  getMealArea,
  formatNumber,
  showToast,
  normalizeNutrition,
  nutritionFromProduct
} from "./utils.js";


class NutriPlanApp {
  constructor() {
    this.api = new NutriplanAPI();
    this.log = new FoodLog();

    this.page = $("#pageContent");

    this.categories = [];
    this.areas = [];

    this.meals = [];
    this.products = [];

    this.selectedCategory = "";
    this.selectedArea = "";
    this.selectedGrade = "";

    window.addEventListener("hashchange", () => this.route());

    this.route();
  }


  async route() {
    const hash = window.location.hash || "#/home";
    const route = hash.slice(2);

    const [page, id] = route.split("/");

    this.updateNavigation(page);

    const titles = {
      home: [
        "Meals & Recipes",
        "Discover delicious and nutritious recipes tailored for you"
      ],
      foodlog: [
        "Food Log",
        "Track your daily nutrition and food intake"
      ],
      scanner: [
        "Product Scanner",
        "Search packaged foods by name or barcode"
      ],
      meal: [
        "Recipe Details",
        "View full recipe information and nutrition facts"
      ]
    };

    const pageInfo = titles[page] || titles.home;

    $("#pageTitle").textContent = pageInfo[0];
    $("#pageSubtitle").textContent = pageInfo[1];

    $("#logCount")?.remove();

    switch (page) {
      case "meal":
        if (id) {
          return this.renderMeal(id);
        }
        break;

      case "foodlog":
        return this.renderFoodLog();

      case "scanner":
        return this.renderScanner();

      default:
        return this.renderHome();
    }

    return this.renderHome();
  }


  updateNavigation(currentPage) {
    const activePage = currentPage === "meal" ? "home" : currentPage;

    $$(".side-nav a").forEach(link => {
      link.classList.toggle(
        "active",
        link.dataset.route === activePage
      );
    });
  }


  showLoading() {
    this.page.innerHTML = `
      <div class="page">
        <div class="loading">
          <div class="spinner"></div>
        </div>
      </div>
    `;
  }


  showActionLoader() {
    if ($("#actionLoader")) return;

    document.body.insertAdjacentHTML(
      "beforeend",
      `
        <div id="actionLoader" class="action-loader" aria-live="polite">
          <div class="action-loader-box">
            <span class="spinner"></span>
            <span>Loading...</span>
          </div>
        </div>
      `
    );
  }


  hideActionLoader() {
    $("#actionLoader")?.remove();
  }


  async renderHome() {
    this.showLoading();

    try {
      const [meals, categories, areas] = await Promise.all([
        this.api.getMeals(),
        this.api.getCategories(),
        this.api.getAreas()
      ]);

      this.categories = categories || [];
      this.areas = areas || [];
      this.meals = (meals || []).slice(0, 25);

      this.page.innerHTML = `
        <div class="page">

          <section class="search-row">

            <div class="search-wrap">
              <i class="fa-solid fa-magnifying-glass"></i>

              <input
                id="mealSearch"
                class="search-input"
                placeholder="Search recipes by name, ingredient, or cuisine..."
              >
            </div>

            <div class="pills mt-3" id="areaPills">

              <button
                class="pill active"
                data-area=""
                data-reset="true"
              >
                All Recipes
              </button>

              <button
                class="pill"
                data-area="Egyptian"
              >
                Egyptian
              </button>

              <button
                class="pill"
                data-area=""
                data-reset="true"
              >
                All Cuisines
              </button>

              ${this.areaButtons()}

            </div>

          </section>


          <section class="meal-types">

            <div class="section-head">
              <div>
                <h2>Browse by Meal Type</h2>
                <p>Find the perfect recipe for any time of day</p>
              </div>

              <a href="#/home" class="view-all">
                View All
                <i class="fa-solid fa-chevron-right ms-1"></i>
              </a>
            </div>

            <div class="type-grid">
              ${this.categoryButtons(this.categories.slice(0, 12))}
            </div>

          </section>


          <section class="recipes-section">

            <div class="section-head">

              <div>
                <h2>All Recipes</h2>

                <p>
                  Showing ${this.meals.length} recipes
                </p>
              </div>

              <div class="view-controls" aria-label="Recipe view">

                <button
                  id="gridViewBtn"
                  class="view-toggle active"
                  type="button"
                  title="Grid view"
                >
                  <i class="fa-solid fa-table-cells-large"></i>
                </button>

                <button
                  id="listViewBtn"
                  class="view-toggle"
                  type="button"
                  title="List view"
                >
                  <i class="fa-solid fa-list"></i>
                </button>

              </div>

            </div>


            <div id="mealGrid" class="recipe-grid">
              ${this.renderMealCards(this.meals)}
            </div>


            <div id="mealEmpty" class="empty d-none">
              <i class="fa-regular fa-face-frown"></i>

              <h4>No recipes found</h4>

              <p>
                Try another search or filter.
              </p>
            </div>

          </section>

        </div>
      `;

      this.setupHomeEvents();

    } catch (error) {
      console.error("Failed to load home page:", error);

      this.page.innerHTML = `
        <div class="page">
          <div class="empty">

            <i class="fa-solid fa-triangle-exclamation"></i>

            <h4>Could not load recipes</h4>

            <p>
              Check your internet connection and try again.
            </p>

          </div>
        </div>
      `;
    }
  }


  areaButtons() {
    return this.areas
      .filter(area => {
        const name = area.strArea || area.name || area;

        return String(name).toLowerCase() !== "egyptian";
      })
      .slice(0, 10)
      .map(area => {
        const name = area.strArea || area.name || area;

        return `
          <button
            class="pill"
            data-area="${escapeHTML(name)}"
          >
            ${escapeHTML(name)}
          </button>
        `;
      })
      .join("");
  }


  categoryButtons(categories) {
    const icons = [
      "fa-drumstick-bite",
      "fa-drumstick-bite",
      "fa-cake-candles",
      "fa-drumstick-bite",
      "fa-bowl-food",
      "fa-bowl-food",
      "fa-bacon",
      "fa-fish",
      "fa-seedling",
      "fa-utensils",
      "fa-leaf",
      "fa-tree"
    ];

    return categories
      .map((category, index) => {
        const name =
          category.strCategory ||
          category.name ||
          category;

        const isBeef =
          String(name).toLowerCase() === "beef";

        return `
          <button
            class="type-btn ${isBeef ? "beef-style" : ""}"
            data-cat="${escapeHTML(name)}"
          >
            <span class="type-icon">
              <i class="fa-solid ${icons[index] || "fa-utensils"}"></i>
            </span>

            ${escapeHTML(name)}
          </button>
        `;
      })
      .join("");
  }


  setupHomeEvents() {
    const searchInput = $("#mealSearch");

    searchInput?.addEventListener("input", event => {
      this.filterMeals(event.target.value);
    });


    $$("#areaPills .pill").forEach(button => {
      button.addEventListener("click", () => {
        $$("#areaPills .pill").forEach(item => {
          item.classList.remove("active");
        });

        button.classList.add("active");

        this.selectedArea = button.dataset.area || "";

        if (button.dataset.reset === "true") {
          this.selectedCategory = "";
        }

        this.filterMeals();
      });
    });


    $$(".type-btn").forEach(button => {
      button.addEventListener("click", () => {
        this.selectedCategory = button.dataset.cat || "";

        this.filterMeals();
      });
    });


    const gridButton = $("#gridViewBtn");
    const listButton = $("#listViewBtn");
    const mealGrid = $("#mealGrid");

    const setView = type => {
      const listMode = type === "list";

      mealGrid.classList.toggle("list-view", listMode);

      gridButton.classList.toggle("active", !listMode);
      listButton.classList.toggle("active", listMode);
    };

    gridButton?.addEventListener("click", () => setView("grid"));
    listButton?.addEventListener("click", () => setView("list"));
  }


  renderMealCards(meals) {
    return meals
      .map(meal => {
        const name = getMealName(meal);
        const category = getMealCategory(meal);

        const description = (
          meal.strInstructions ||
          meal.instructions ||
          "Delicious recipe prepared with fresh ingredients."
        ).slice(0, 120);

        return `
          <article class="recipe-card">

            <a href="#/meal/${encodeURIComponent(getMealId(meal))}">

              <img
                class="recipe-image"
                src="${escapeHTML(getMealImage(meal))}"
                alt="${escapeHTML(name)}"
                loading="lazy"
              >

              <div class="recipe-body">

                <div class="recipe-tags">
                  <span class="recipe-tag">
                    <i class="fa-solid fa-tag"></i>
                    ${escapeHTML(category)}
                  </span>
                </div>

                <h3
                  class="recipe-title"
                  title="${escapeHTML(name)}"
                >
                  ${escapeHTML(name)}
                </h3>

                <p class="recipe-desc">
                  ${escapeHTML(description)}
                </p>

                <div class="recipe-foot">

                  <span>
                    <i class="fa-solid fa-utensils"></i>
                    ${escapeHTML(category)}
                  </span>

                  <span>
                    <i class="fa-solid fa-globe"></i>
                    ${escapeHTML(getMealArea(meal))}
                  </span>

                </div>

              </div>

            </a>

          </article>
        `;
      })
      .join("");
  }


  filterMeals(searchText = "") {
    const search =
      searchText ||
      $("#mealSearch")?.value ||
      "";

    const query = search.trim().toLowerCase();

    const filtered = this.meals.filter(meal => {
      const name = getMealName(meal).toLowerCase();
      const category = getMealCategory(meal);
      const area = getMealArea(meal);

      const matchesSearch =
        !query || name.includes(query);

      const matchesCategory =
        !this.selectedCategory ||
        category === this.selectedCategory;

      const matchesArea =
        !this.selectedArea ||
        area === this.selectedArea;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesArea
      );
    });


    const grid = $("#mealGrid");

    if (!grid) return;

    const isListView =
      grid.classList.contains("list-view");

    grid.innerHTML = this.renderMealCards(filtered);

    grid.classList.toggle(
      "list-view",
      isListView
    );

    $("#mealEmpty")?.classList.toggle(
      "d-none",
      filtered.length !== 0
    );
  }


  async renderMeal(id) {
    this.showLoading();

    try {
      const meal = await this.api.getMeal(id);

      if (!meal) {
        throw new Error("Meal not found");
      }

      const nutrition = normalizeNutrition(meal);
      const ingredients = this.getIngredients(meal);

      this.page.innerHTML = `
        <div class="page">

          <div class="detail-page">

            ${this.renderMealCover(meal, nutrition)}

            <div class="detail-actions">

              <button
                id="logMealBtn"
                class="btn-main"
              >
                <i class="fa-solid fa-book-medical me-1"></i>
                Log This Meal
              </button>

            </div>


            <div class="detail-layout">

              <div class="detail-main">

                ${this.renderIngredients(ingredients)}

                ${this.renderInstructions(meal)}

                ${this.renderVideo()}

              </div>


              <aside class="detail-side">

                ${this.renderNutrition(nutrition)}

                <div class="detail-box mt-3">

                  <h3>Recipe Source</h3>

                  <a
                    href="${escapeHTML(meal.strSource || "#")}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="view-all"
                  >
                    View Original Recipe
                    <i class="fa-solid fa-arrow-up-right-from-square"></i>
                  </a>

                </div>

              </aside>

            </div>

          </div>

        </div>
      `;


      $("#logMealBtn")?.addEventListener("click", () => {
        this.addMealToLog(meal, nutrition);
      });

    } catch (error) {
      console.error("Failed to load meal:", error);

      this.page.innerHTML = `
        <div class="page">
          <div class="empty">

            <i class="fa-solid fa-triangle-exclamation"></i>

            <h4>
              Meal details could not be loaded
            </h4>

          </div>
        </div>
      `;
    }
  }


  getIngredients(meal) {
    const ingredients = [];

    for (let i = 1; i <= 20; i++) {
      const ingredient = meal[`strIngredient${i}`];
      const measure = meal[`strMeasure${i}`];

      if (!ingredient?.trim()) continue;

      const amount = measure?.trim()
        ? `${measure.trim()} `
        : "";

      ingredients.push(
        `${amount}${ingredient.trim()}`
      );
    }

    return ingredients;
  }


  renderMealCover(meal, nutrition) {
    return `
      <div class="detail-cover">

        <img
          src="${escapeHTML(getMealImage(meal))}"
          alt="${escapeHTML(getMealName(meal))}"
        >

        <div class="detail-cover-content">

          <span class="recipe-tag">
            ${escapeHTML(getMealCategory(meal))}
          </span>

          <h2>
            ${escapeHTML(getMealName(meal))}
          </h2>

          <div class="detail-meta">

            <span>
              <i class="fa-regular fa-clock"></i>
              30 min
            </span>

            <span>
              <i class="fa-solid fa-utensils"></i>
              4 servings
            </span>

            <span>
              <i class="fa-solid fa-fire"></i>
              ${formatNumber(nutrition.calories)}
              cal/serving
            </span>

          </div>

        </div>

      </div>
    `;
  }


  renderIngredients(ingredients) {
    return `
      <div class="detail-box">

        <h3>

          <i
            class="fa-solid fa-list-check me-2"
            style="color:var(--green)"
          ></i>

          Ingredients

          <span
            class="float-end text-muted"
            style="font-size:8px"
          >
            ${ingredients.length} items
          </span>

        </h3>

        <div class="ingredient-grid">

          ${ingredients
            .map(item => `
              <div class="ingredient">

                <input
                  type="checkbox"
                  class="me-1"
                >

                ${escapeHTML(item)}

              </div>
            `)
            .join("")}

        </div>

      </div>
    `;
  }


  renderInstructions(meal) {
    return `
      <div class="detail-box">

        <h3>

          <i
            class="fa-solid fa-list-ol me-2"
            style="color:var(--green)"
          ></i>

          Instructions

        </h3>

        <p class="instructions mb-0">
          ${escapeHTML(
            meal.strInstructions ||
            "No instructions available."
          )}
        </p>

      </div>
    `;
  }


  renderVideo() {
    // Replace this ID with the actual video ID
    // when the API provides one.
    const youtubeId = "4aZr5hZXP_s";

    if (!youtubeId) return "";

    return `
      <div class="detail-box">

        <h3>
          <i class="fa-brands fa-youtube me-2 text-danger"></i>
          Preparation Video
        </h3>

        <div class="video-wrap">

          <iframe
            src="https://www.youtube.com/embed/${youtubeId}"
            allowfullscreen
          ></iframe>

        </div>

      </div>
    `;
  }


  renderNutrition(nutrition) {
    return `
      <div class="nutrition-box">

        <h3>

          <i
            class="fa-solid fa-chart-pie me-2"
            style="color:var(--green)"
          ></i>

          Nutrition Facts

        </h3>

        <small style="font-size:8px;color:#8a95a3">
          Per serving
        </small>

        <div class="calorie-big">

          <small>
            Calories per serving
          </small>

          <strong>
            ${formatNumber(nutrition.calories)}
          </strong>

          <span>
            Total:
            ${formatNumber(nutrition.calories)}
            Cal
          </span>

        </div>

        ${this.nutritionBar(
          "Protein",
          nutrition.protein,
          "g"
        )}

        ${this.nutritionBar(
          "Carbs",
          nutrition.carbs,
          "g"
        )}

        ${this.nutritionBar(
          "Fat",
          nutrition.fat,
          "g"
        )}

        ${this.nutritionBar(
          "Fiber",
          nutrition.fiber,
          "g"
        )}

      </div>
    `;
  }


  nutritionBar(label, value, unit) {
    const percentage = Math.min(
      100,
      Math.max(8, Number(value) || 0)
    );

    return `
      <div class="nbar">

        <div class="nbar-head">

          <span>${label}</span>

          <b>
            ${formatNumber(value)}${unit}
          </b>

        </div>

        <div class="nbar-track">

          <div
            class="nbar-fill"
            style="width:${percentage}%"
          ></div>

        </div>

      </div>
    `;
  }


  addMealToLog(meal, nutrition) {
    this.log.add({
      type: "meal",
      name: getMealName(meal),
      image: getMealImage(meal),
      ...nutrition
    });

    showToast(
      `${getMealName(meal)} added to Food Log`
    );
  }


  renderFoodLog() {
    const totals = this.log.totals();
    const targets = this.log.targets;
    const entries = this.log.getByDate();

    const percentage = (value, target) => {
      if (!target) return 0;

      return Math.min(
        100,
        Math.round((value / target) * 100)
      );
    };

    const today = new Date();

    this.page.innerHTML = `
      <div class="page">

        <div class="log-page">

          <section class="log-banner">

            <div>

              <h2>
                <i class="fa-solid fa-calculator me-2"></i>
                Daily Food Log
              </h2>

              <p>
                Track and monitor your daily nutrition intake
              </p>

            </div>

            <div class="today">

              <small>Today</small>

              <b>
                ${today.toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "short",
                  day: "numeric"
                })}
              </b>

            </div>

          </section>


          <section class="log-panel">

            <h3>
              <i class="fa-solid fa-fire text-warning me-2"></i>
              Today's Nutrition
            </h3>

            <div class="metric-grid">

              ${this.metric(
                "Calories",
                totals.calories,
                targets.calories,
                "kcal",
                percentage(
                  totals.calories,
                  targets.calories
                )
              )}

              ${this.metric(
                "Protein",
                totals.protein,
                targets.protein,
                "g",
                percentage(
                  totals.protein,
                  targets.protein
                )
              )}

              ${this.metric(
                "Carbs",
                totals.carbs,
                targets.carbs,
                "g",
                percentage(
                  totals.carbs,
                  targets.carbs
                )
              )}

              ${this.metric(
                "Fat",
                totals.fat,
                targets.fat,
                "g",
                percentage(
                  totals.fat,
                  targets.fat
                )
              )}

            </div>

            <hr
              style="
                border:0;
                border-top:1px solid #eef1f3;
                margin:14px 0;
              "
            >

            <div
              style="
                font-size:9px;
                color:#334155;
                margin-bottom:5px;
              "
            >
              Logged Items (${entries.length})
            </div>

            ${
              entries.length
                ? entries
                    .map(entry => this.logItem(entry))
                    .join("")
                : this.emptyLog()
            }

          </section>


          <section class="log-panel">

            <h3>
              <i class="fa-regular fa-calendar text-primary me-2"></i>
              Weekly Overview
            </h3>

            <div class="weekly">
              ${this.weekDays()}
            </div>

          </section>


          <div class="summary-grid">

            <div class="summary">
              <small>Weekly Average</small>
              <b>${formatNumber(totals.calories)} kcal</b>
            </div>

            <div class="summary">
              <small>Total Items This Week</small>
              <b>${this.log.count()} items</b>
            </div>

            <div class="summary">
              <small>Days On Goal</small>
              <b>0 / 7</b>
            </div>

          </div>

        </div>

      </div>
    `;
  }


  emptyLog() {
    return `
      <div class="empty py-4">

        <i class="fa-solid fa-utensils"></i>

        <h4>No food logged today</h4>

        <p>
          Start tracking your nutrition by logging meals
          or scanning products
        </p>

        <div class="d-flex justify-content-center gap-2">

          <a href="#/home" class="btn-main">
            ＋ Browse Recipes
          </a>

          <a href="#/scanner" class="btn-blue">
            ▥ Scan Product
          </a>

        </div>

      </div>
    `;
  }


  metric(label, value, target, unit, percent) {
    return `
      <div class="metric">

        <div class="metric-top">
          <span>${label}</span>
          <span>${percent}%</span>
        </div>

        <div class="metric-track">

          <div
            class="metric-fill"
            style="width:${percent}%"
          ></div>

        </div>

        <div class="metric-val">
          ${formatNumber(value)} ${unit}
        </div>

        <div class="metric-target">
          / ${formatNumber(target)} ${unit}
        </div>

      </div>
    `;
  }


  weekDays() {
    const today = new Date();
    const days = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);

      date.setDate(
        today.getDate() - i
      );

      days.push(`
        <div class="day ${i === 0 ? "active" : ""}">

          ${date.toLocaleDateString("en-US", {
            weekday: "short"
          })}

          <b>${date.getDate()}</b>

          <small>0 kcal</small>

        </div>
      `);
    }

    return days.join("");
  }


  async renderScanner() {
    this.page.innerHTML = `
      <div class="page">

        <div class="scanner-page">

          <section class="scanner-banner">

            <h2>
              <i class="fa-solid fa-barcode me-2"></i>
              Product Search &amp; Barcode Scanner
            </h2>

            <p>
              Search for packaged food products to view
              nutrition information
            </p>


            <div class="scanner-line">

              <input
                id="productSearch"
                placeholder="Search by product name (e.g., Cheerios, Nutella, Coca-Cola...)"
              >

              <button
                id="productBtn"
                class="btn-light-custom"
              >
                Search
              </button>

            </div>


            <div class="scanner-or">
              or
            </div>


            <div class="scanner-line">

              <input
                id="barcodeInput"
                placeholder="Enter barcode number (e.g., 7613034626844)"
              >

              <button
                id="barcodeBtn"
                class="btn-orange"
              >
                <i class="fa-solid fa-magnifying-glass me-1"></i>
                Lookup
              </button>

            </div>

          </section>


          <div class="filter-label">

            Filter by Nutri-Score:

            <span class="grade-pills d-inline-flex ms-2">

              ${["", "A", "B", "C", "D", "E"]
                .map(grade => `
                  <button
                    class="grade ${grade ? grade.toLowerCase() : "all"}"
                    data-grade="${grade}"
                  >
                    ${grade || "All"}
                  </button>
                `)
                .join("")}

            </span>

          </div>


          <div class="section-head">

            <div>
              <h2>Browse by Category</h2>
            </div>

          </div>


          <div class="pills mb-3">

            <button class="pill active">
              Breakfast Cereals
            </button>

            <button class="pill">
              Beverages
            </button>

            <button class="pill">
              Snacks
            </button>

            <button class="pill">
              Dairy Products
            </button>

            <button class="pill">
              Fruits
            </button>

            <button class="pill">
              Vegetables
            </button>

            <button class="pill">
              Breads
            </button>

            <button class="pill">
              Meats
            </button>

          </div>


          <div id="productResults">

            ${this.emptyProducts()}

          </div>

        </div>

      </div>
    `;

    this.setupScannerEvents();
  }


  setupScannerEvents() {
    $("#productBtn")?.addEventListener("click", () => {
      this.searchProduct(
        $("#productSearch").value.trim()
      );
    });


    $("#barcodeBtn")?.addEventListener("click", () => {
      this.searchProduct(
        $("#barcodeInput").value.trim()
      );
    });


    $("#productSearch")?.addEventListener(
      "keydown",
      event => {
        if (event.key === "Enter") {
          this.searchProduct(
            event.target.value.trim()
          );
        }
      }
    );


    $("#barcodeInput")?.addEventListener(
      "keydown",
      event => {
        if (event.key === "Enter") {
          this.searchProduct(
            event.target.value.trim()
          );
        }
      }
    );


    $$(".grade").forEach(button => {
      button.addEventListener("click", () => {
        this.selectedGrade =
          button.dataset.grade || "";

        $$(".grade").forEach(item => {
          item.classList.remove("active");
        });

        button.classList.add("active");

        this.applyProductFilter();
      });
    });
  }


  async searchProduct(term) {
    if (!term) {
      showToast(
        "Enter a product name or barcode",
        "warning"
      );

      return;
    }

    this.showActionLoader();

    $("#productResults").innerHTML = `
      <div class="loading col-12">
        <div class="spinner"></div>
      </div>
    `;

    try {
      let products = [];

      const isBarcode = /^\d{8,14}$/.test(term);

      if (isBarcode) {
        const product =
          await this.api.getProductByBarcode(term);

        if (product) {
          products = [product];
        }
      } else {
        products =
          await this.api.searchProducts(term);
      }

      this.products = products || [];

      this.applyProductFilter();

    } catch (error) {
      console.error("Product search failed:", error);

      $("#productResults").innerHTML = `
        <div class="empty col-12">

          <i class="fa-solid fa-triangle-exclamation"></i>

          <h4>Search failed</h4>

          <p>
            Please try another product or barcode.
          </p>

        </div>
      `;
    } finally {
      setTimeout(() => {
        this.hideActionLoader();
      }, 250);
    }
  }


  applyProductFilter() {
    const filteredProducts =
      this.products.filter(product => {
        const grade = this.getProductGrade(product);

        return (
          !this.selectedGrade ||
          grade === this.selectedGrade
        );
      });


    $("#productResults").innerHTML =
      filteredProducts.length
        ? `
          <div class="product-grid">
            ${filteredProducts
              .map(product => this.productCard(product))
              .join("")}
          </div>
        `
        : this.emptyProducts();


    this.setupProductButtons();
  }


  getProductGrade(product) {
    return (
      product.nutriscore_grade ||
      product.nutrition_grade_fr ||
      ""
    ).toUpperCase();
  }


  setupProductButtons() {
    $$(".add-product").forEach(button => {
      button.addEventListener("click", () => {
        const product = this.products.find(item => {
          return String(
            item.code || item.id
          ) === button.dataset.id;
        });

        if (!product) return;

        this.addProductToLog(product);
      });
    });
  }


  addProductToLog(product) {
    const nutrition =
      nutritionFromProduct(product);

    this.showActionLoader();

    setTimeout(() => {
      this.log.add({
        type: "product",

        name:
          product.product_name ||
          product.productName ||
          "Product",

        image:
          product.image_front_small_url ||
          product.image_url ||
          "",

        ...nutrition
      });

      this.hideActionLoader();

      showToast(
        `${product.product_name || "Product"} added to Food Log`
      );
    }, 350);
  }


  productCard(product) {
    const nutrition =
      nutritionFromProduct(product);

    const grade =
      this.getProductGrade(product) || "?";

    const id =
      product.code ||
      product.id ||
      Math.random();

    const image =
      product.image_front_url ||
      product.image_front_small_url ||
      product.image_url ||
      "";

    const name =
      product.product_name ||
      product.productName ||
      "Unnamed product";

    const brand =
      product.brands ||
      product.brand_owner ||
      "Food product";


    return `
      <article class="product-card">

        <img
          class="product-image"
          src="${escapeHTML(image)}"
          alt="${escapeHTML(name)}"
        >


        <div class="product-body">

          <div class="d-flex justify-content-between gap-2">

            <h4 class="product-name">
              ${escapeHTML(name)}
            </h4>

            <div class="nutri-grade">
              ${escapeHTML(grade)}
            </div>

          </div>


          <div class="product-brand">
            ${escapeHTML(brand)}
          </div>


          <div class="product-macros">

            <div class="pm">
              <b>${formatNumber(nutrition.calories)}</b>
              <span>kcal</span>
            </div>

            <div class="pm">
              <b>${formatNumber(nutrition.protein)}g</b>
              <span>protein</span>
            </div>

            <div class="pm">
              <b>${formatNumber(nutrition.carbs)}g</b>
              <span>carbs</span>
            </div>

            <div class="pm">
              <b>${formatNumber(nutrition.fat)}g</b>
              <span>fat</span>
            </div>

          </div>


          <button
            class="btn-main w-100 add-product"
            data-id="${escapeHTML(id)}"
          >
            ＋ Add to Food Log
          </button>

        </div>

      </article>
    `;
  }


  emptyProducts() {
    return `
      <div class="empty">

        <i class="fa-solid fa-box-open"></i>

        <h4>No products to display</h4>

        <p>
          Search for a product or browse by category
        </p>

      </div>
    `;
  }


  nutriBox(label, value, unit) {
    return `
      <div class="nutri-box">

        <strong>
          ${formatNumber(value)}
        </strong>

        <span>
          ${unit} ${label}
        </span>

      </div>
    `;
  }
}


new NutriPlanApp();