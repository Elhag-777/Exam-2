# NutriPlan — JavaScript Exam

## Included
- Home page with 25 meals.
- Search + category + area filtering.
- Meal details: ingredients, instructions, YouTube video and nutrition.
- `Log This Meal` button.
- Food Log using LocalStorage.
- Daily calories / protein / carbs / fat targets.
- Product Scanner by name or barcode.
- Nutri-Score filtering.
- Product nutrition + Add to Food Log.
- Hash routing: `#/home`, `#/foodlog`, `#/scanner`, `#/meal/:id`.
- OOP structure with `NutriplanAPI`, `FoodLog`, and `NutriPlanApp`.
- Custom NutriPlan API is attempted first, with TheMealDB/OpenFoodFacts fallbacks so the project remains usable.

## Run
Open `index.html` with a local server. Recommended:
- VS Code → Live Server
- Or `npx serve .`

Do not open through `file://` if your browser blocks ES modules.

## API notes
The app tries the exam backend first:
`https://nutriplan-api.vercel.app`

Fallbacks:
- TheMealDB for meals
- OpenFoodFacts for products

Meal nutrition is read from the exam API when available; otherwise a lightweight client-side estimate is shown so the UI still works.

## Food Log
Food Log is fully included and uses LocalStorage. `Log This Meal` adds meals to the current day, and Product Scanner items can also be logged. Open the project with VS Code and run `index.html` with Live Server.
