import { todayKey } from "./utils.js";

const KEY = "nutriplan_food_log";
const TARGET_KEY = "nutriplan_targets";

const DEFAULT_TARGETS = {
  calories: 2200,
  protein: 140,
  carbs: 250,
  fat: 70
};

export class FoodLog {
  constructor() {
    this.entries = JSON.parse(localStorage.getItem(KEY) || "[]");
    this.targets = {...DEFAULT_TARGETS, ...(JSON.parse(localStorage.getItem(TARGET_KEY) || "{}"))};
  }

  save() {
    localStorage.setItem(KEY, JSON.stringify(this.entries));
  }

  saveTargets() {
    localStorage.setItem(TARGET_KEY, JSON.stringify(this.targets));
  }

  add(item) {
    const entry = {
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      date: todayKey(),
      time: new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}),
      type: item.type || "meal",
      name: item.name,
      image: item.image || "",
      calories: Number(item.calories) || 0,
      protein: Number(item.protein) || 0,
      carbs: Number(item.carbs) || 0,
      fat: Number(item.fat) || 0,
      fiber: Number(item.fiber) || 0
    };
    this.entries.push(entry);
    this.save();
    return entry;
  }

  remove(id) {
    this.entries = this.entries.filter(x => x.id !== id);
    this.save();
  }

  getByDate(date = todayKey()) {
    return this.entries.filter(x => x.date === date);
  }

  totals(date = todayKey()) {
    return this.getByDate(date).reduce((a,x) => {
      a.calories += x.calories; a.protein += x.protein; a.carbs += x.carbs; a.fat += x.fat; a.fiber += x.fiber;
      return a;
    }, {calories:0,protein:0,carbs:0,fat:0,fiber:0});
  }

  setTargets(targets) {
    this.targets = {
      calories:Number(targets.calories)||DEFAULT_TARGETS.calories,
      protein:Number(targets.protein)||DEFAULT_TARGETS.protein,
      carbs:Number(targets.carbs)||DEFAULT_TARGETS.carbs,
      fat:Number(targets.fat)||DEFAULT_TARGETS.fat
    };
    this.saveTargets();
  }

  count() { return this.entries.length; }
}