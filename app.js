/* ==========================================================================
   LeanCut STL — Main Application Controller
   Multi-profile, Multi-day nutrition + symptom logs, STL Protein/$ leaderboard,
   Quick Meals, Store Grocery List, InBody Tracker, & Gemini AI Coach UI
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'leancut_stl_v2';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 46; // r=46 => ~289.03

  const STORES = {
    aldi: { id: 'aldi', name: 'Aldi', short: 'Aldi', location: 'St. Charles Rock Rd area' },
    walmart: { id: 'walmart', name: 'Walmart', short: 'Walmart', location: 'St. Charles Rock Rd' },
    target: { id: 'target', name: 'Target', short: 'Target', location: 'St. Charles Rock Rd' },
    schnucks: { id: 'schnucks', name: 'Schnucks', short: 'Schnucks', location: 'St. Louis local' },
    costco: { id: 'costco', name: 'Costco', short: 'Costco', location: 'Kirkland bulk' },
    tirupati: { id: 'tirupati', name: 'Tirupati Farmers Market', short: 'Tirupati', location: 'Manchester Rd' }
  };

  const WORKOUT_OPTIONS = ['Rest', 'Lifting', 'Cardio', 'Steps 8k+'];
  const EXERCISE_PRESETS = [
    { name: 'Push Day (Chest/Shoulders/Tri)', type: 'strength', sets: 12, reps: 10, weightLb: null, minutes: 35, caloriesBurned: 220 },
    { name: 'Pull Day (Back/Biceps)', type: 'strength', sets: 12, reps: 10, weightLb: null, minutes: 35, caloriesBurned: 220 },
    { name: 'Leg Day (Squats/RDL/Lunges)', type: 'strength', sets: 12, reps: 10, weightLb: null, minutes: 40, caloriesBurned: 280 },
    { name: 'Full Body Dumbbells', type: 'strength', sets: 10, reps: 12, weightLb: null, minutes: 30, caloriesBurned: 210 },
    { name: 'Core & Mobility', type: 'mobility', sets: null, reps: null, weightLb: null, minutes: 15, caloriesBurned: 75 },
    { name: '30-Min Incline Walk', type: 'cardio', sets: null, reps: null, weightLb: null, minutes: 30, caloriesBurned: 185 },
    { name: '20-Min Brisk Walk', type: 'cardio', sets: null, reps: null, weightLb: null, minutes: 20, caloriesBurned: 105 },
    { name: '20-Min HIIT / Cycling', type: 'cardio', sets: null, reps: null, weightLb: null, minutes: 20, caloriesBurned: 210 }
  ];
  const SYMPTOM_OPTIONS = [
    'Feeling Great',
    'Bloating',
    'Gas',
    'Low Energy',
    'Afternoon Crash',
    'High Hunger / Cravings',
    'Constipation',
    'Acid Reflux',
    'Poor Sleep',
    'Muscle Soreness',
    'Headache'
  ];

  const AI_PROMPTS = {
    weekly_review:
      'Analyze my past 7 days of food logs, macros, fiber, daily food cost, InBody goal, and logged symptoms. Point out what went well, 2-3 specific patterns or gaps (including any likely food-symptom links), ask me 2 targeted follow-up questions about how I felt this week if anything is missing, and give me a concrete 3-step plan for the coming week using my St. Louis stores.',
    symptom_detective:
      'Act as my interactive Symptom Detective. Review my past 7 days of meals and logged symptoms. First, note any quick observations you already see (e.g., fiber spikes, meal timing, whey/dairy/dal tolerance, calorie deficit fatigue). Then ask me 3 focused, easy-to-answer questions about my digestion, energy, hunger, sleep, or recovery so we can pinpoint triggers and dial in better food swaps within my exact diet rules.',
    meal_plan:
      'Build a practical, budget-friendly 1-day meal plan for tomorrow that hits my exact daily Protein, Calorie, and Fiber targets while strictly following my diet rules. Include my Morning Anchor if enabled, keep every meal <= 15 minutes prep, prioritize active Weekly Deals from my St. Louis stores (Aldi, Costco, Walmart, Target, Schnucks, Tirupati), and list the exact macro totals and estimated daily cost.',
    grocery_optimizer:
      'Review my last 7 days of workouts, lifting sessions, steps, protein intake, and InBody muscle mass (SMM). Tell me if my training + protein combination is strong enough to preserve muscle during fat loss, and give me 3 specific exercise & recovery adjustments for next week.'
  };

  // ==================== INLINE FALLBACK DATASETS (for file:// offline use) ====================
  const FALLBACK_FOODS = {
    lastUpdated: '2026-12-26',
    foods: [
      { id: 'costco-greek-yogurt-48', name: 'Nonfat Plain Greek Yogurt (48 oz)', brand: 'Kirkland Signature', store: 'costco', category: 'Dairy & Whey', packageSize: '48 oz', packagePrice: 4.96, servingsPerPackage: 8, servingDesc: '3/4 cup (170g)', proteinPerServing: 18, caloriesPerServing: 100, fiberPerServing: 0, prepMinutes: 0, weeklyDeal: false, bestValue: true, dealNote: 'Everyday Costco staple — 29g protein per $1' },
      { id: 'aldi-greek-yogurt-32', name: 'Nonfat Plain Greek Yogurt (32 oz)', brand: 'Friendly Farms', store: 'aldi', category: 'Dairy & Whey', packageSize: '32 oz', packagePrice: 2.79, servingsPerPackage: 5.3, servingDesc: '3/4 cup (170g)', proteinPerServing: 18, caloriesPerServing: 100, fiberPerServing: 0, prepMinutes: 0, weeklyDeal: true, bestValue: true, dealNote: 'Aldi Rock Rd rollback — best small-tub yogurt value' },
      { id: 'costco-cottage-cheese-48', name: 'Low-Fat 2% Cottage Cheese (3 lb)', brand: 'Daisy / Kirkland', store: 'costco', category: 'Dairy & Whey', packageSize: '48 oz (3 lb)', packagePrice: 5.80, servingsPerPackage: 12, servingDesc: '1/2 cup (113g)', proteinPerServing: 13, caloriesPerServing: 90, fiberPerServing: 0, prepMinutes: 0, weeklyDeal: false, bestValue: true, dealNote: 'High-casein slow protein for savory bowls' },
      { id: 'aldi-cottage-cheese-24', name: 'Low-Fat 2% Cottage Cheese (24 oz)', brand: 'Friendly Farms', store: 'aldi', category: 'Dairy & Whey', packageSize: '24 oz', packagePrice: 2.65, servingsPerPackage: 6, servingDesc: '1/2 cup (113g)', proteinPerServing: 13, caloriesPerServing: 90, fiberPerServing: 0, prepMinutes: 0, weeklyDeal: false, bestValue: true, dealNote: 'Zero-prep savory staple under $0.45/serving' },
      { id: 'aldi-eggs-12', name: 'Large Grade A Eggs (12 ct)', brand: 'Goldhen', store: 'aldi', category: 'Eggs', packageSize: '12 count', packagePrice: 1.95, servingsPerPackage: 6, servingDesc: '2 large eggs', proteinPerServing: 12, caloriesPerServing: 140, fiberPerServing: 0, prepMinutes: 5, weeklyDeal: true, bestValue: true, dealNote: 'Aldi St. Charles Rock Rd weekly low' },
      { id: 'walmart-eggs-12', name: 'Large White Eggs (12 ct)', brand: 'Great Value', store: 'walmart', category: 'Eggs', packageSize: '12 count', packagePrice: 2.24, servingsPerPackage: 6, servingDesc: '2 large eggs', proteinPerServing: 12, caloriesPerServing: 140, fiberPerServing: 0, prepMinutes: 5, weeklyDeal: false, bestValue: false, dealNote: 'Consistent everyday price on Rock Rd' },
      { id: 'costco-egg-whites-96', name: 'Liquid Egg Whites (6 × 16 oz)', brand: 'Kirkland Signature', store: 'costco', category: 'Eggs', packageSize: '96 oz (6 cartons)', packagePrice: 11.99, servingsPerPackage: 22, servingDesc: '1/2 cup (122g)', proteinPerServing: 13, caloriesPerServing: 65, fiberPerServing: 0, prepMinutes: 4, weeklyDeal: false, bestValue: true, dealNote: 'Pure lean protein — 80% calories from protein' },
      { id: 'aldi-egg-whites-32', name: 'Liquid Egg Whites (32 oz)', brand: 'Simply Nature / Friendly Farms', store: 'aldi', category: 'Eggs', packageSize: '32 oz carton', packagePrice: 3.99, servingsPerPackage: 8, servingDesc: '1/2 cup (113g)', proteinPerServing: 12, caloriesPerServing: 60, fiberPerServing: 0, prepMinutes: 4, weeklyDeal: false, bestValue: false, dealNote: 'Great smaller carton if fridge is tight' },
      { id: 'aldi-black-beans-15', name: 'Canned Black Beans (15 oz)', brand: "Dakota's Pride", store: 'aldi', category: 'Legumes & Dal', packageSize: '15 oz can', packagePrice: 0.75, servingsPerPackage: 3.5, servingDesc: '1/2 cup drained', proteinPerServing: 7, caloriesPerServing: 110, fiberPerServing: 6, prepMinutes: 2, weeklyDeal: true, bestValue: true, dealNote: '24.5g protein + 21g fiber for 75 cents!' },
      { id: 'walmart-black-beans-15', name: 'Canned Black Beans (15 oz)', brand: 'Great Value', store: 'walmart', category: 'Legumes & Dal', packageSize: '15 oz can', packagePrice: 0.86, servingsPerPackage: 3.5, servingDesc: '1/2 cup drained', proteinPerServing: 7, caloriesPerServing: 110, fiberPerServing: 6, prepMinutes: 2, weeklyDeal: false, bestValue: false, dealNote: 'Fast 2-min microwave burrito bowl base' },
      { id: 'tirupati-moong-dal-4lb', name: 'Dry Moong Dal — Split Yellow (4 lb)', brand: 'Laxmi / Swad', store: 'tirupati', category: 'Legumes & Dal', packageSize: '4 lb bag', packagePrice: 5.99, servingsPerPackage: 40, servingDesc: '1/4 cup dry (45g)', proteinPerServing: 11, caloriesPerServing: 160, fiberPerServing: 7, prepMinutes: 15, weeklyDeal: false, bestValue: true, dealNote: '73g protein per $1 — fast-cooking gentle dal' },
      { id: 'tirupati-masoor-dal-4lb', name: 'Dry Masoor Dal — Red Lentils (4 lb)', brand: 'Swad / Deep', store: 'tirupati', category: 'Legumes & Dal', packageSize: '4 lb bag', packagePrice: 5.49, servingsPerPackage: 40, servingDesc: '1/4 cup dry (45g)', proteinPerServing: 11, caloriesPerServing: 160, fiberPerServing: 5, prepMinutes: 15, weeklyDeal: true, bestValue: true, dealNote: 'Tirupati Manchester Rd bulk special — #1 protein/$1' },
      { id: 'tirupati-chana-4lb', name: 'Dry Kabuli Chana / Chickpeas (4 lb)', brand: 'Laxmi', store: 'tirupati', category: 'Legumes & Dal', packageSize: '4 lb bag', packagePrice: 5.99, servingsPerPackage: 40, servingDesc: '1/4 cup dry (45g)', proteinPerServing: 9, caloriesPerServing: 160, fiberPerServing: 6, prepMinutes: 15, weeklyDeal: false, bestValue: true, dealNote: 'Batch-cook in Instant Pot for the whole week' },
      { id: 'aldi-tofu-14', name: 'Extra-Firm Tofu (14 oz)', brand: 'Earth Grown', store: 'aldi', category: 'Tofu & Paneer', packageSize: '14 oz block', packagePrice: 1.79, servingsPerPackage: 4.5, servingDesc: '3 oz (85g)', proteinPerServing: 9, caloriesPerServing: 80, fiberPerServing: 1, prepMinutes: 10, weeklyDeal: false, bestValue: true, dealNote: 'Leaner than paneer — crisp in air fryer or skillet' },
      { id: 'walmart-tofu-14', name: 'Extra-Firm Tofu (14 oz)', brand: 'Nasoya / Marketside', store: 'walmart', category: 'Tofu & Paneer', packageSize: '14 oz block', packagePrice: 1.98, servingsPerPackage: 4.5, servingDesc: '3 oz (85g)', proteinPerServing: 9, caloriesPerServing: 80, fiberPerServing: 1, prepMinutes: 10, weeklyDeal: false, bestValue: false, dealNote: 'Reliable backup when Aldi is out of stock' },
      { id: 'tirupati-paneer-14', name: 'Fresh Malai Paneer Block (14 oz)', brand: 'Nanak / Gopi', store: 'tirupati', category: 'Tofu & Paneer', packageSize: '14 oz block', packagePrice: 4.49, servingsPerPackage: 5, servingDesc: '80g cubed/crumbled', proteinPerServing: 15, caloriesPerServing: 220, fiberPerServing: 0, prepMinutes: 10, weeklyDeal: true, bestValue: false, dealNote: 'Weekend fresh-stock special on Manchester Rd' },
      { id: 'costco-paneer-28', name: 'Paneer Twin Pack (2 × 14 oz)', brand: 'Verka / Nanak', store: 'costco', category: 'Tofu & Paneer', packageSize: '28 oz (2 blocks)', packagePrice: 8.49, servingsPerPackage: 10, servingDesc: '80g cubed/crumbled', proteinPerServing: 15, caloriesPerServing: 220, fiberPerServing: 0, prepMinutes: 10, weeklyDeal: false, bestValue: false, dealNote: 'Freeze second block for quick paneer bhurji' },
      { id: 'aldi-string-cheese-12', name: 'Light Mozzarella String Cheese (12 ct)', brand: 'Happy Farms', store: 'aldi', category: 'Dairy & Whey', packageSize: '12 sticks', packagePrice: 3.19, servingsPerPackage: 12, servingDesc: '1 stick (28g)', proteinPerServing: 6, caloriesPerServing: 50, fiberPerServing: 0, prepMinutes: 0, weeklyDeal: false, bestValue: true, dealNote: 'Zero-cook 50 kcal / 6g protein pocket snack' },
      { id: 'target-string-cheese-12', name: 'Light Mozzarella String Cheese (12 ct)', brand: 'Good & Gather', store: 'target', category: 'Dairy & Whey', packageSize: '12 sticks', packagePrice: 3.79, servingsPerPackage: 12, servingDesc: '1 stick (28g)', proteinPerServing: 6, caloriesPerServing: 50, fiberPerServing: 0, prepMinutes: 0, weeklyDeal: false, bestValue: false, dealNote: 'Use Target Circle 5% RedCard discount' },
      { id: 'costco-whey-5lb', name: 'Ascent / ON Gold Standard Whey (5 lb)', brand: 'Ascent / Optimum Nutrition', store: 'costco', category: 'Dairy & Whey', packageSize: '5 lb bag/tub', packagePrice: 62.99, servingsPerPackage: 73, servingDesc: '1 scoop (31g) in water', proteinPerServing: 25, caloriesPerServing: 120, fiberPerServing: 0, prepMinutes: 1, weeklyDeal: true, bestValue: true, dealNote: 'Morning Anchor (~$0.86/scoop when on Costco promo)' },
      { id: 'target-whey-2lb', name: 'ON Gold Standard 100% Whey (2 lb)', brand: 'Optimum Nutrition', store: 'target', category: 'Dairy & Whey', packageSize: '2 lb tub', packagePrice: 33.99, servingsPerPackage: 29, servingDesc: '1 scoop (31g) in water', proteinPerServing: 24, caloriesPerServing: 120, fiberPerServing: 0, prepMinutes: 1, weeklyDeal: false, bestValue: false, dealNote: 'Good smaller backup tub between Costco runs' },
      { id: 'costco-chia-3lb', name: 'Organic Black Chia Seeds (3 lb)', brand: 'Kirkland / Nutiva', store: 'costco', category: 'Fiber Boosters', packageSize: '48 oz (3 lb)', packagePrice: 10.49, servingsPerPackage: 48, servingDesc: '2 tbsp (28g)', proteinPerServing: 5, caloriesPerServing: 140, fiberPerServing: 10, prepMinutes: 0, weeklyDeal: false, bestValue: true, dealNote: '10g fiber per serving for just $0.22' },
      { id: 'aldi-chia-12', name: 'Organic Chia Seeds (12 oz)', brand: 'Simply Nature', store: 'aldi', category: 'Fiber Boosters', packageSize: '12 oz pouch', packagePrice: 4.49, servingsPerPackage: 12, servingDesc: '2 tbsp (28g)', proteinPerServing: 5, caloriesPerServing: 140, fiberPerServing: 10, prepMinutes: 0, weeklyDeal: false, bestValue: false, dealNote: 'Easy grab at Aldi for overnight whey cups' },
      { id: 'target-psyllium-12', name: 'Psyllium Husk Powder (12 oz)', brand: 'NOW / Up&Up', store: 'target', category: 'Fiber Boosters', packageSize: '12 oz jar', packagePrice: 8.99, servingsPerPackage: 38, servingDesc: '1 tbsp (9g) in water', proteinPerServing: 0, caloriesPerServing: 30, fiberPerServing: 7, prepMinutes: 1, weeklyDeal: false, bestValue: true, dealNote: 'Hit 35g fiber target with almost zero extra kcal' },
      { id: 'schnucks-edamame-16', name: 'Shelled Steamable Edamame (16 oz)', brand: 'Schnucks / Birds Eye', store: 'schnucks', category: 'Legumes & Dal', packageSize: '16 oz frozen bag', packagePrice: 2.49, servingsPerPackage: 5, servingDesc: '2/3 cup shelled', proteinPerServing: 11, caloriesPerServing: 120, fiberPerServing: 5, prepMinutes: 4, weeklyDeal: true, bestValue: true, dealNote: 'Schnucks Rewards digital coupon — protein + fiber combo' },
      { id: 'aldi-high-fiber-bread', name: 'Keto-Friendly High-Fiber Wheat Bread', brand: "L'oven Fresh", store: 'aldi', category: 'High-Fiber Staples', packageSize: '14 oz loaf', packagePrice: 3.99, servingsPerPackage: 7, servingDesc: '2 slices toasted', proteinPerServing: 8, caloriesPerServing: 70, fiberPerServing: 16, prepMinutes: 2, weeklyDeal: false, bestValue: true, dealNote: '16g fiber + 8g protein for only 70 kcal!' },
      { id: 'schnucks-carb-balance-tortillas', name: 'Carb Balance High-Fiber Tortillas (8 ct)', brand: 'Mission', store: 'schnucks', category: 'High-Fiber Staples', packageSize: '8 soft taco tortillas', packagePrice: 4.49, servingsPerPackage: 8, servingDesc: '1 tortilla', proteinPerServing: 5, caloriesPerServing: 70, fiberPerServing: 17, prepMinutes: 1, weeklyDeal: false, bestValue: false, dealNote: 'Half your daily fiber in one wrap' },
      { id: 'walmart-frozen-spinach', name: 'Frozen Chopped Spinach / Broccoli (12 oz)', brand: 'Great Value', store: 'walmart', category: 'High-Fiber Staples', packageSize: '12 oz steamable bag', packagePrice: 1.18, servingsPerPackage: 4, servingDesc: '1 cup (85g)', proteinPerServing: 3, caloriesPerServing: 25, fiberPerServing: 2, prepMinutes: 3, weeklyDeal: false, bestValue: true, dealNote: 'Cheap high-volume filler for scrambles and tofu bowls' }
    ]
  };

  const FALLBACK_MEALS = {
    lastUpdated: '2026-12-26',
    meals: [
      { id: 'morning-whey-anchor', name: 'Morning Anchor: Whey Protein Shake', category: 'Morning Anchor', prepMinutes: 1, protein: 25, calories: 120, fiber: 0, estCost: 1.00, stores: ['costco', 'target'], tags: ['No-Cook', 'Zero Milk'], description: '1 scoop Ascent or ON Gold Standard Whey shaken with 10 oz cold water and ice.', steps: ['Add 10 oz cold water and ice to shaker bottle (no milk).', 'Add 1 scoop Ascent or ON Gold Standard Whey.', 'Shake 15 seconds and drink.'], ingredients: [{ name: 'Ascent / ON Gold Standard Whey Protein', store: 'costco', qty: '1 tub/bag', estPrice: 1.00 }] },
      { id: 'egg-white-scramble-toast', name: 'Egg White & Whole Egg Scramble + High-Fiber Toast', category: 'Savory Fast', prepMinutes: 8, protein: 34, calories: 350, fiber: 16, estCost: 1.95, stores: ['aldi', 'costco', 'walmart'], tags: ['High-Protein', 'High-Fiber'], description: '2 whole eggs + 1/2 cup liquid egg whites scrambled with spinach over 2 slices high-fiber toast.', steps: ['Warm 1 cup chopped spinach in nonstick skillet for 60 sec.', 'Whisk 2 whole eggs + 1/2 cup liquid egg whites + spices (no milk).', 'Scramble 3-4 min and serve with 2 slices toasted Aldi High-Fiber Bread.'], ingredients: [{ name: 'Large Eggs (12 ct)', store: 'aldi', qty: '1 dozen', estPrice: 1.95 }, { name: 'Liquid Egg Whites', store: 'costco', qty: '1 carton', estPrice: 2.00 }, { name: 'Keto-Friendly High-Fiber Wheat Bread', store: 'aldi', qty: '1 loaf', estPrice: 3.99 }, { name: 'Frozen Chopped Spinach', store: 'walmart', qty: '1 bag', estPrice: 1.18 }] },
      { id: 'savory-yogurt-cottage-bowl', name: 'Savory Spiced Greek Yogurt & Cottage Cheese Bowl', category: 'No-Cook Bowl', prepMinutes: 3, protein: 33, calories: 260, fiber: 6, estCost: 1.45, stores: ['costco', 'aldi', 'tirupati'], tags: ['No-Cook', 'High-Protein'], description: 'Creamy raita-inspired high-protein bowl topped with chia seeds, roasted cumin, chaat masala, and cucumber.', steps: ['Combine 3/4 cup Nonfat Plain Greek Yogurt + 1/2 cup Low-Fat Cottage Cheese.', 'Stir in 1 tbsp chia seeds, roasted cumin, chaat masala, black salt, and cucumber.'], ingredients: [{ name: 'Nonfat Plain Greek Yogurt (48 oz)', store: 'costco', qty: '1 tub', estPrice: 4.96 }, { name: 'Low-Fat 2% Cottage Cheese (24 oz)', store: 'aldi', qty: '1 tub', estPrice: 2.65 }, { name: 'Organic Chia Seeds', store: 'aldi', qty: '1 pouch', estPrice: 4.49 }, { name: 'Chaat Masala & Roasted Cumin', store: 'tirupati', qty: '1 pack', estPrice: 2.29 }] },
      { id: 'paneer-bhurji-10min', name: '10-Min High-Protein Paneer Bhurji', category: 'Indian-Style', prepMinutes: 10, protein: 31, calories: 410, fiber: 6, estCost: 2.60, stores: ['tirupati', 'costco', 'walmart'], tags: ['Indian-Style', 'Skillet'], description: 'Crumbled fresh paneer tossed with onion, tomato, turmeric, ginger-garlic paste, and frozen spinach.', steps: ['Crumble 160g paneer.', 'Saute onion, ginger-garlic paste, tomato in 1 tsp oil for 3 min.', 'Add spices and 1 cup spinach for 2 min, then fold in paneer and lemon juice for 3 min.'], ingredients: [{ name: 'Fresh Paneer Block (14 oz)', store: 'tirupati', qty: '1 block', estPrice: 4.49 }, { name: 'Ginger-Garlic Paste & Garam Masala', store: 'tirupati', qty: '1 jar', estPrice: 3.49 }, { name: 'Frozen Chopped Spinach', store: 'walmart', qty: '1 bag', estPrice: 1.18 }] },
      { id: 'black-bean-egg-burrito-bowl', name: 'Microwave Black Bean & Egg Burrito Bowl', category: 'Savory Fast', prepMinutes: 6, protein: 31, calories: 410, fiber: 14, estCost: 1.65, stores: ['aldi', 'walmart'], tags: ['Budget King', 'High-Fiber'], description: 'Warm cumin-spiced black beans topped with 2 eggs + 1/3 cup egg whites, salsa, and Greek yogurt.', steps: ['Rinse 1 cup Aldi black beans and microwave 90 sec with cumin and salsa.', 'Quick-scramble 2 eggs + 1/3 cup egg whites.', 'Combine and top with 2 tbsp Plain Greek Yogurt.'], ingredients: [{ name: 'Canned Black Beans (15 oz)', store: 'aldi', qty: '2 cans', estPrice: 1.50 }, { name: 'Large Eggs (12 ct)', store: 'aldi', qty: '1 dozen', estPrice: 1.95 }, { name: 'Nonfat Plain Greek Yogurt (32 oz)', store: 'aldi', qty: '1 tub', estPrice: 2.79 }, { name: 'Chunky Salsa', store: 'walmart', qty: '1 jar', estPrice: 2.18 }] },
      { id: 'tirupati-moong-dal-bowl', name: 'Tirupati Moong Dal Tadka Batch Bowl', category: 'Indian-Style', prepMinutes: 15, protein: 26, calories: 370, fiber: 14, estCost: 0.95, stores: ['tirupati', 'aldi'], tags: ['Under $1', 'High-Fiber'], description: 'Hearty yellow moong dal paired with cottage cheese or a boiled egg for a complete amino profile.', steps: ['Pressure cook or simmer 1/2 cup rinsed moong dal with turmeric and salt.', 'Pour quick cumin-hing-garlic tadka over dal.', 'Serve with 1 boiled egg or 1/4 cup cottage cheese.'], ingredients: [{ name: 'Dry Moong Dal — Split Yellow (4 lb)', store: 'tirupati', qty: '1 bag', estPrice: 5.99 }, { name: 'Cumin Seeds & Hing (Tadka Spices)', store: 'tirupati', qty: '1 pack', estPrice: 2.49 }, { name: 'Large Eggs (12 ct)', store: 'aldi', qty: '1 dozen', estPrice: 1.95 }] },
      { id: 'chia-whey-overnight-cup', name: 'Chia + Whey Overnight Cup (Water-Based)', category: 'No-Cook Bowl', prepMinutes: 3, protein: 32, calories: 280, fiber: 10, estCost: 1.35, stores: ['costco', 'aldi'], tags: ['No-Cook', 'Zero Milk'], description: 'Strictly milk-free pudding: 1 scoop whey shaken in cold water, thickened with chia seeds and Greek yogurt.', steps: ['Shake 1 scoop whey with 6 oz cold water until smooth (no liquid milk).', 'Stir in 2 tbsp chia seeds + cinnamon; stir again after 5 min.', 'Chill 2+ hrs and top with 1/4 cup Plain Greek Yogurt.'], ingredients: [{ name: 'Ascent / ON Gold Standard Whey Protein', store: 'costco', qty: '1 tub/bag', estPrice: 1.00 }, { name: 'Organic Black Chia Seeds (3 lb)', store: 'costco', qty: '1 bag', estPrice: 10.49 }, { name: 'Nonfat Plain Greek Yogurt (32 oz)', store: 'aldi', qty: '1 tub', estPrice: 2.79 }] },
      { id: 'masala-tofu-edamame-bowl', name: 'Crispy Pan-Seared Masala Tofu & Edamame Bowl', category: 'Indian-Style', prepMinutes: 12, protein: 31, calories: 340, fiber: 8, estCost: 1.85, stores: ['aldi', 'schnucks', 'tirupati'], tags: ['Lean Cut', 'Plant Protein'], description: 'Spiced extra-firm tofu cubes tossed with steamable shelled edamame and tandoori spice.', steps: ['Cube 7 oz extra-firm tofu and pan-sear/air-fry 8-10 min with tandoori masala.', 'Microwave 2/3 cup shelled edamame 3 min and toss with lime juice.'], ingredients: [{ name: 'Extra-Firm Tofu (14 oz)', store: 'aldi', qty: '1 block', estPrice: 1.79 }, { name: 'Shelled Steamable Edamame (16 oz)', store: 'schnucks', qty: '1 bag', estPrice: 2.49 }, { name: 'Tandoori Masala Spice Blend', store: 'tirupati', qty: '1 box', estPrice: 2.29 }] },
      { id: 'egg-cottage-high-fiber-wrap', name: 'High-Fiber Egg & Cottage Cheese Wrap', category: 'Savory Fast', prepMinutes: 7, protein: 36, calories: 345, fiber: 17, estCost: 2.05, stores: ['aldi', 'schnucks', 'costco'], tags: ['36g Protein', '17g Fiber'], description: 'Fluffy cottage-cheese-folded egg scramble wrapped in a Mission Carb Balance high-fiber tortilla.', steps: ['Whisk 2 eggs + 1/3 cup egg whites + 1/2 cup cottage cheese.', 'Scramble 4 min until creamy.', 'Wrap in warmed Carb Balance tortilla with salsa and toast 30 sec.'], ingredients: [{ name: 'Carb Balance High-Fiber Tortillas (8 ct)', store: 'schnucks', qty: '1 pack', estPrice: 4.49 }, { name: 'Large Eggs (12 ct)', store: 'aldi', qty: '1 dozen', estPrice: 1.95 }, { name: 'Low-Fat 2% Cottage Cheese (3 lb)', store: 'costco', qty: '1 tub', estPrice: 5.80 }, { name: 'Liquid Egg Whites', store: 'costco', qty: '1 carton', estPrice: 2.00 }] },
      { id: 'desk-saver-string-yogurt-psyllium', name: '2-Min Desk Saver: String Cheese + Greek Yogurt + Psyllium Cooler', category: 'No-Cook Bowl', prepMinutes: 2, protein: 30, calories: 230, fiber: 7, estCost: 1.55, stores: ['aldi', 'target', 'costco'], tags: ['2-Min', 'No-Cook'], description: 'Zero-cooking rescue combo: 2 light string cheese sticks + 3/4 cup Greek yogurt + lemon psyllium fiber water.', steps: ['Pair 2 light string cheese sticks with 3/4 cup Plain Greek Yogurt.', 'Stir 1 tbsp psyllium husk into 12 oz cold lemon water and drink promptly.'], ingredients: [{ name: 'Light Mozzarella String Cheese (12 ct)', store: 'aldi', qty: '1 pack', estPrice: 3.19 }, { name: 'Nonfat Plain Greek Yogurt (48 oz)', store: 'costco', qty: '1 tub', estPrice: 4.96 }, { name: 'Psyllium Husk Powder (12 oz)', store: 'target', qty: '1 jar', estPrice: 8.99 }] }
    ]
  };

  // ==================== APP STATE ====================
  let foodsData = [];
  let foodsLastUpdated = '2026-12-26';
  let mealsData = [];
  let state = null;

  // Capture Chrome's WebAPK install prompt immediately (before async fetch finishes!)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    ui.deferredInstallPrompt = e;
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (!isStandalone) {
      const banner = document.getElementById('install-app-banner');
      if (banner) { banner.hidden = false; banner.style.display = ''; }
    }
  });
  window.addEventListener('appinstalled', () => {
    ui.deferredInstallPrompt = null;
    const banner = document.getElementById('install-app-banner');
    if (banner) { banner.hidden = true; banner.style.display = 'none'; }
    toast('LeanCut STL installed to your phone! 🎉');
  });

  const ui = {
    activeTab: 'dashboard',
    selectedDate: getTodayStr(),
    foodSearch: '',
    foodSort: 'proteinPerDollar',
    foodStore: 'all',
    foodCategory: 'all',
    foodPrep: 'all',
    dealsOnly: false,
    leaderboardView: 'cards',
    mealSearch: '',
    mealStore: 'all',
    mealCategory: 'all',
    mealPrepMax: 15,
    groceryStoreFilter: 'all',
    foodSubTab: 'meals',
    aiBusy: false,
    ttsEnabled: false,
    lastAutoLogUndo: null,
    deferredInstallPrompt: null,
    timerTargetSec: 90,
    timerRemainingSec: 90,
    timerInterval: null
  };

  // ==================== UTILITIES ====================
  function getTodayStr() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDateHuman(dateStr) {
    const today = getTodayStr();
    const yesterday = window.LeanCutAI.shiftDateStr(today, -1);
    if (dateStr === today) return 'Today';
    if (dateStr === yesterday) return 'Yesterday';
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function uid(prefix = 'id') {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function toast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2900);
  }

  function createDefaultProfile() {
    const today = getTodayStr();
    return {
      id: 'default-cut-stl',
      name: 'My Cut (STL)',
      avatar: '🥚',
      dietType: 'Eggetarian',
      dietRules: 'NO liquid milk. Eggs, whey, Greek yogurt, cottage cheese, paneer & string cheese allowed.',
      targets: {
        protein: 125,
        calories: 1850,
        fiber: 35,
        dailyBudget: 10.0,
        goalBf: 20.0
      },
      morningAnchor: {
        enabled: true,
        name: 'Morning Anchor: Whey Protein Shake (Water)',
        protein: 25,
        calories: 120,
        fiber: 0,
        cost: 1.0
      },
      aiKeyOverride: '',
      inbodyScans: [
        { id: 'scan-baseline', date: '2026-12-26', weight: 160.4, smm: 65.9, bf: 27.0 }
      ],
      logsByDate: {
        [today]: {
          meals: [
            {
              id: uid('anchor'),
              name: 'Morning Anchor: Whey Protein Shake (Water)',
              protein: 25,
              calories: 120,
              fiber: 0,
              cost: 1.0,
              servings: 1,
              isAnchor: true
            }
          ],
          checkIn: null
        }
      },
      groceryList: [
        { id: uid('g'), name: 'Nonfat Plain Greek Yogurt (48 oz)', store: 'costco', qty: '1 tub', estPrice: 4.96, checked: false },
        { id: uid('g'), name: 'Large Grade A Eggs (12 ct)', store: 'aldi', qty: '1 dozen', estPrice: 1.95, checked: false },
        { id: uid('g'), name: 'Canned Black Beans (15 oz)', store: 'aldi', qty: '2 cans', estPrice: 1.50, checked: false },
        { id: uid('g'), name: 'Dry Moong Dal — Split Yellow (4 lb)', store: 'tirupati', qty: '1 bag', estPrice: 5.99, checked: false }
      ],
      aiChatHistory: []
    };
  }

  function createDefaultState() {
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const defaultProf = createDefaultProfile();
    return {
      version: 2,
      theme: prefersDark ? 'dark' : 'light',
      aiConfig: {
        globalApiKey: '',
        model: 'gemini-flash-latest',
        availableModels: [...window.LeanCutAI.DEFAULT_MODELS]
      },
      activeProfileId: defaultProf.id,
      profiles: [defaultProf]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.profiles) || !parsed.profiles.length) {
        return createDefaultState();
      }
      if (!parsed.aiConfig) {
        parsed.aiConfig = {
          globalApiKey: '',
          model: 'gemini-flash-latest',
          availableModels: [...window.LeanCutAI.DEFAULT_MODELS]
        };
      }
      return parsed;
    } catch (_) {
      return createDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      toast('Storage full — consider exporting & clearing old chats.');
    }
  }

  function getActiveProfile() {
    let p = state.profiles.find((x) => x.id === state.activeProfileId);
    if (!p) {
      p = state.profiles[0];
      state.activeProfileId = p.id;
    }
    if (!Array.isArray(p.customFoods)) p.customFoods = [];
    if (!Array.isArray(p.customMeals)) p.customMeals = [];
    return p;
  }

  function getAllFoods() {
    const prof = getActiveProfile();
    return [...enrichFoods(prof.customFoods || []), ...foodsData];
  }

  function getAllMeals() {
    const prof = getActiveProfile();
    return [...(prof.customMeals || []), ...mealsData];
  }

  function getEffectiveApiKey() {
    const prof = getActiveProfile();
    return (prof.aiKeyOverride && prof.aiKeyOverride.trim()) || (state.aiConfig.globalApiKey || '').trim();
  }

  function ensureDayEntry(profile, dateStr, seedAnchor = false) {
    if (!profile.logsByDate) profile.logsByDate = {};
    if (!profile.logsByDate[dateStr]) {
      const meals = [];
      if (seedAnchor && profile.morningAnchor?.enabled) {
        meals.push({
          id: uid('anchor'),
          name: profile.morningAnchor.name,
          protein: Number(profile.morningAnchor.protein) || 0,
          calories: Number(profile.morningAnchor.calories) || 0,
          fiber: Number(profile.morningAnchor.fiber) || 0,
          cost: Number(profile.morningAnchor.cost) || 0,
          servings: 1,
          isAnchor: true
        });
      }
      profile.logsByDate[dateStr] = { meals, exercises: [], steps: 0, checkIn: null };
    } else {
      if (!Array.isArray(profile.logsByDate[dateStr].meals)) profile.logsByDate[dateStr].meals = [];
      if (!Array.isArray(profile.logsByDate[dateStr].exercises)) profile.logsByDate[dateStr].exercises = [];
      if (typeof profile.logsByDate[dateStr].steps !== 'number') profile.logsByDate[dateStr].steps = 0;
    }
    return profile.logsByDate[dateStr];
  }

  // ==================== DATA LOADING (fetch + file:// fallback) ====================
  async function loadDatasets() {
    let usedFallback = false;
    try {
      const [foodsRes, mealsRes] = await Promise.all([
        fetch('./data/foods.json', { cache: 'no-cache' }),
        fetch('./data/meals.json', { cache: 'no-cache' })
      ]);
      if (!foodsRes.ok || !mealsRes.ok) throw new Error('Fetch not OK');
      const fJson = await foodsRes.json();
      const mJson = await mealsRes.json();
      foodsData = enrichFoods(fJson.foods || []);
      foodsLastUpdated = fJson.lastUpdated || '2026-12-26';
      mealsData = mJson.meals || [];
    } catch (_) {
      usedFallback = true;
      foodsData = enrichFoods(FALLBACK_FOODS.foods);
      foodsLastUpdated = FALLBACK_FOODS.lastUpdated;
      mealsData = FALLBACK_MEALS.meals;
    }

    const banner = document.getElementById('fallback-banner');
    if (banner) {
      banner.hidden = !usedFallback;
      banner.style.display = usedFallback ? '' : 'none';
    }
    const upd = document.getElementById('foods-updated-date');
    if (upd) upd.textContent = foodsLastUpdated;
  }

  function enrichFoods(rawFoods) {
    return rawFoods.map((f) => {
      const totalProtein = (Number(f.proteinPerServing) || 0) * (Number(f.servingsPerPackage) || 1);
      const price = Number(f.packagePrice) || 0.01;
      const proteinPerDollar = totalProtein / price;
      const costPerServing = price / (Number(f.servingsPerPackage) || 1);
      const costPer30g = totalProtein > 0 ? (30 / totalProtein) * price : 999;
      return {
        ...f,
        totalProtein: Math.round(totalProtein * 10) / 10,
        proteinPerDollar: Math.round(proteinPerDollar * 10) / 10,
        costPerServing: Math.round(costPerServing * 100) / 100,
        costPer30g: costPer30g < 999 ? Math.round(costPer30g * 100) / 100 : null
      };
    });
  }

  // ==================== THEME & NAVIGATION ====================
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    const icon = document.getElementById('theme-icon');
    if (icon) icon.textContent = state.theme === 'dark' ? '☀️' : '🌙';
  }

  function switchTab(tabId) {
    ui.activeTab = tabId;
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      const active = panel.id === `panel-${tabId}`;
      panel.hidden = !active;
      panel.classList.toggle('active', active);
    });
    document.querySelectorAll('.nav-btn, .mobile-nav-btn').forEach((btn) => {
      const active = btn.dataset.tab === tabId;
      btn.classList.toggle('active', active);
      if (btn.hasAttribute('aria-selected')) btn.setAttribute('aria-selected', String(active));
    });
    if (tabId === 'coach') renderCoachTab();
    if (tabId === 'grocery') renderGroceryTab();
    if (tabId === 'dashboard') renderDashboard();
    if (tabId === 'exercise') renderExerciseTab();
    if (tabId === 'food') {
      renderMealsTab();
      renderLeaderboard();
    }
  }

  function switchFoodSubTab(subTab) {
    ui.foodSubTab = subTab;
    document.getElementById('seg-meals')?.classList.toggle('active', subTab === 'meals');
    document.getElementById('seg-leaderboard')?.classList.toggle('active', subTab === 'leaderboard');
    const mealsEl = document.getElementById('subpanel-meals');
    const lbEl = document.getElementById('subpanel-leaderboard');
    if (mealsEl) mealsEl.hidden = subTab !== 'meals';
    if (lbEl) lbEl.hidden = subTab !== 'leaderboard';
  }

  // ==================== HEADER & BADGES ====================
  function renderHeader() {
    const prof = getActiveProfile();
    document.getElementById('active-profile-avatar').textContent = prof.avatar || '🥚';
    document.getElementById('active-profile-name').textContent = prof.name;
    const shortRule = (prof.dietRules || '').split('.')[0];
    document.getElementById('header-diet-badge').textContent = shortRule
      ? `${prof.dietType} · ${shortRule}`
      : prof.dietType;

    const hasKey = Boolean(getEffectiveApiKey());
    const dot = document.getElementById('ai-key-dot');
    if (dot) {
      dot.classList.toggle('connected', hasKey);
      dot.title = hasKey ? 'Gemini AI Studio key configured' : 'No Gemini API key set';
    }

    const unchecked = (prof.groceryList || []).filter((i) => !i.checked).length;
    ['desktop-grocery-badge', 'mobile-grocery-badge'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.hidden = unchecked === 0;
      el.textContent = unchecked;
    });
  }

  // ==================== TAB 1: DASHBOARD ====================
  function renderDashboard() {
    const prof = getActiveProfile();
    const isToday = ui.selectedDate === getTodayStr();
    const dayEntry = ensureDayEntry(prof, ui.selectedDate, isToday);
    saveState();

    // Date bar
    const datePicker = document.getElementById('date-picker');
    datePicker.value = ui.selectedDate;
    document.getElementById('date-human-label').textContent = formatDateHuman(ui.selectedDate);
    document.getElementById('btn-jump-today').hidden = isToday;

    // 7-day interactive strip
    const weekly = window.LeanCutAI.computeLocalWeeklySummary(prof, getTodayStr());
    const strip = document.getElementById('week-day-strip');
    strip.innerHTML = weekly.dailySeries
      .map((d) => {
        const active = d.date === ui.selectedDate ? 'active' : '';
        const dots = [];
        if (d.hit) dots.push('<span class="dot-mini protein-hit" title="Protein goal hit"></span>');
        else if (d.hasLog) dots.push('<span class="dot-mini has-log" title="Meals logged"></span>');
        if (d.hasSymptom) dots.push('<span class="dot-mini has-symptom" title="Check-in logged"></span>');
        return `<button class="day-pill ${active}" data-select-date="${d.date}">
          <span>${d.dayShort}</span>
          <span class="dp-num">${d.dayNum}</span>
          <span class="day-dots">${dots.join('')}</span>
        </button>`;
      })
      .join('');

    // Totals & Progress Rings
    const totals = (dayEntry.meals || []).reduce(
      (acc, m) => {
        const mult = Number(m.servings ?? 1);
        acc.protein += (Number(m.protein) || 0) * mult;
        acc.calories += (Number(m.calories) || 0) * mult;
        acc.fiber += (Number(m.fiber) || 0) * mult;
        acc.cost += (Number(m.cost) || 0) * mult;
        return acc;
      },
      { protein: 0, calories: 0, fiber: 0, cost: 0 }
    );

    const tgt = prof.targets;
    setRing('ring-protein', totals.protein, tgt.protein, false);
    setRing('ring-calories', totals.calories, tgt.calories, true);
    setRing('ring-fiber', totals.fiber, tgt.fiber, false);

    document.getElementById('val-protein').textContent = `${Math.round(totals.protein)}g`;
    document.getElementById('tgt-protein').textContent = `/ ${tgt.protein}g`;
    document.getElementById('val-calories').textContent = Math.round(totals.calories).toLocaleString();
    document.getElementById('tgt-calories').textContent = `/ ${Number(tgt.calories).toLocaleString()}`;
    document.getElementById('val-fiber').textContent = `${Math.round(totals.fiber)}g`;
    document.getElementById('tgt-fiber').textContent = `/ ${tgt.fiber}g`;

    document.getElementById('val-cost').textContent = `$${totals.cost.toFixed(2)}`;
    document.getElementById('tgt-cost').textContent = `Budget: $${Number(tgt.dailyBudget || 10).toFixed(2)}/day`;
    const costPct = Math.min(100, (totals.cost / Math.max(1, tgt.dailyBudget || 10)) * 100);
    document.getElementById('bar-cost').style.width = `${costPct}%`;
    const eff = totals.cost > 0 ? `${(totals.protein / totals.cost).toFixed(1)}g P/$1` : '— g P/$1';
    document.getElementById('val-efficiency').textContent = eff;

    const dayBurn = (dayEntry.exercises || []).reduce((s, ex) => s + (Number(ex.caloriesBurned) || 0), 0);
    const daySteps = Number(dayEntry.steps || 0);
    const actEl = document.getElementById('dash-activity-summary');
    if (actEl) actEl.textContent = `🔥 ${Math.round(dayBurn)} kcal burned · 👟 ${daySteps.toLocaleString()} steps`;

    const remP = Math.max(0, Math.round(tgt.protein - totals.protein));
    const remCal = Math.round(tgt.calories - totals.calories);
    const remFib = Math.max(0, Math.round(tgt.fiber - totals.fiber));
    document.getElementById('remaining-summary').textContent =
      remP === 0 && remFib === 0 && remCal >= 0
        ? `Targets dialed in! ${remCal} kcal buffer remaining.`
        : `Need ${remP}g protein · ${remCal >= 0 ? `${remCal} kcal left` : `${Math.abs(remCal)} kcal over`} · ${remFib}g fiber left`;

    // Quick add strip (top 4 meals)
    const quickBar = document.getElementById('quick-add-bar');
    quickBar.innerHTML = mealsData
      .slice(1, 6)
      .map(
        (m) => `<button class="quick-add-pill" data-quick-log-meal="${m.id}">+ ${escapeHtml(m.name.split(':')[0].slice(0, 26))} (${m.protein}g P)</button>`
      )
      .join('');

    // Logged meals list
    document.getElementById('logged-count-label').textContent = `${dayEntry.meals.length} item${dayEntry.meals.length === 1 ? '' : 's'} logged`;
    const listEl = document.getElementById('logged-meals-list');
    if (!dayEntry.meals.length) {
      listEl.innerHTML = `<li class="empty-state">No meals logged for ${formatDateHuman(ui.selectedDate)}. Tap <strong>+ Log Meal</strong> or pick a quick meal above.</li>`;
    } else {
      listEl.innerHTML = dayEntry.meals
        .map((m) => {
          const srv = Number(m.servings ?? 1);
          const p = Math.round(m.protein * srv);
          const c = Math.round(m.calories * srv);
          const f = Math.round(m.fiber * srv);
          const cost = (m.cost * srv).toFixed(2);
          return `<li class="logged-item">
            <div class="logged-info">
              <div class="logged-title">
                <span>${escapeHtml(m.name)}</span>
                ${m.isAnchor ? '<span class="badge badge-success">Anchor</span>' : ''}
              </div>
              <div class="logged-macros">${p}g P · ${c} kcal · ${f}g fiber · $${cost}</div>
            </div>
            <div class="logged-controls">
              <button class="qty-btn" data-meal-step="-0.5" data-entry-id="${m.id}" aria-label="Decrease serving">−</button>
              <span class="qty-label">${srv}x</span>
              <button class="qty-btn" data-meal-step="0.5" data-entry-id="${m.id}" aria-label="Increase serving">+</button>
              <button class="icon-btn-sm" data-remove-entry="${m.id}" aria-label="Remove meal">✕</button>
            </div>
          </li>`;
        })
        .join('');
    }

    renderCheckIn(dayEntry.checkIn);
    renderWeeklySnapshot(weekly, tgt);
    renderInBody(prof);
  }

  function setRing(id, val, target, warnOver) {
    const circle = document.getElementById(id);
    if (!circle) return;
    const ratio = target > 0 ? Math.min(1, val / target) : 0;
    circle.style.strokeDashoffset = RING_CIRCUMFERENCE * (1 - ratio);
    circle.classList.toggle('ring-over', Boolean(warnOver && val > target * 1.05));
  }

  function renderCheckIn(checkIn) {
    const ci = checkIn || { energy: 0, hunger: 0, digestion: 0, sleep: 0, workout: '', symptoms: [], notes: '' };
    const badge = document.getElementById('checkin-saved-badge');
    const isLogged = Boolean(checkIn && (ci.energy || ci.digestion || ci.hunger || ci.sleep || (ci.symptoms && ci.symptoms.length) || ci.notes));
    badge.textContent = isLogged ? 'Logged ✓' : 'Not logged';
    badge.className = `badge ${isLogged ? 'badge-success' : 'badge-muted'}`;

    document.querySelectorAll('.rating-pills').forEach((wrap) => {
      const key = wrap.dataset.rating;
      const cur = Number(ci[key] || 0);
      wrap.innerHTML = [1, 2, 3, 4, 5]
        .map((n) => `<button type="button" class="rating-dot ${cur === n ? 'active' : ''}" data-set-rating="${key}" data-val="${n}">${n}</button>`)
        .join('');
    });

    document.getElementById('workout-chips').innerHTML = WORKOUT_OPTIONS.map(
      (w) => `<button type="button" class="chip ${ci.workout === w ? 'active' : ''}" data-set-workout="${w}">${w}</button>`
    ).join('');

    const activeSyms = new Set(ci.symptoms || []);
    document.getElementById('symptom-chips').innerHTML = SYMPTOM_OPTIONS.map(
      (s) => `<button type="button" class="chip ${activeSyms.has(s) ? 'symptom-active' : ''}" data-toggle-symptom="${escapeHtml(s)}">${escapeHtml(s)}</button>`
    ).join('');

    document.getElementById('checkin-notes').value = ci.notes || '';
  }

  function updateCurrentCheckIn(mutator, showToastMsg) {
    const prof = getActiveProfile();
    const day = ensureDayEntry(prof, ui.selectedDate, ui.selectedDate === getTodayStr());
    if (!day.checkIn) {
      day.checkIn = { energy: 0, hunger: 0, digestion: 0, sleep: 0, workout: '', symptoms: [], notes: '' };
    }
    mutator(day.checkIn);
    saveState();
    renderDashboard();
    if (showToastMsg) toast(showToastMsg);
  }

  function renderWeeklySnapshot(weekly, tgt) {
    document.getElementById('weekly-streak-badge').textContent = `${weekly.proteinHitDays}/7 hit`;
    document.getElementById('weekly-mini-stats').innerHTML = `
      <div class="mini-stat"><div class="mini-stat-label">Avg Protein</div><div class="mini-stat-val">${weekly.avgProtein}g</div></div>
      <div class="mini-stat"><div class="mini-stat-label">Avg Calories</div><div class="mini-stat-val">${weekly.avgCalories.toLocaleString()}</div></div>
      <div class="mini-stat"><div class="mini-stat-label">Avg Fiber</div><div class="mini-stat-val">${weekly.avgFiber}g</div></div>
      <div class="mini-stat"><div class="mini-stat-label">Avg Daily Cost</div><div class="mini-stat-val">$${weekly.avgCost.toFixed(2)}</div></div>
    `;

    const maxP = Math.max(tgt.protein * 1.15, ...weekly.dailySeries.map((d) => d.protein), 50);
    document.getElementById('weekly-protein-bars').innerHTML = weekly.dailySeries
      .map((d) => {
        const h = Math.max(6, Math.round((d.protein / maxP) * 60));
        return `<div class="bar-col">
          <span class="bar-val">${d.protein || ''}</span>
          <div class="bar-stick ${d.hit ? 'hit' : ''}" style="height:${h}px" title="${d.date}: ${d.protein}g P, ${d.calories} kcal"></div>
          <span class="bar-day">${d.dayShort[0]}</span>
        </div>`;
      })
      .join('');
  }

  function renderInBody(prof) {
    const scans = [...(prof.inbodyScans || [])].sort((a, b) => a.date.localeCompare(b.date));
    const baseline = scans[0];
    const latest = scans[scans.length - 1];
    const goalBf = Number(prof.targets.goalBf || 20.0);

    document.getElementById('inbody-subtitle').textContent = `Goal: Drop below ${goalBf.toFixed(1)}% Body Fat while preserving SMM`;
    document.getElementById('inbody-count').textContent = scans.length;
    const bfPill = document.getElementById('inbody-bf-pill');
    if (bfPill && latest) bfPill.textContent = `${latest.bf.toFixed(1)}% BF`;

    if (!latest) {
      document.getElementById('inbody-summary').innerHTML = `<div class="empty-state">No InBody scan logged yet.</div>`;
      return;
    }

    const fatMass = latest.weight * (latest.bf / 100);
    const leanMass = latest.weight - fatMass;
    const estGoalWeight = leanMass / (1 - goalBf / 100);
    const smmDelta = baseline ? latest.smm - baseline.smm : 0;
    const smmBadge =
      scans.length > 1
        ? ` (${smmDelta >= 0 ? '+' : ''}${smmDelta.toFixed(1)} lb)`
        : '';

    document.getElementById('inbody-summary').innerHTML = `
      <div class="mini-stat"><div class="mini-stat-label">Weight</div><div class="mini-stat-val">${latest.weight.toFixed(1)} lb</div><div class="muted-text">Goal ~${estGoalWeight.toFixed(1)} lb</div></div>
      <div class="mini-stat"><div class="mini-stat-label">Muscle (SMM)</div><div class="mini-stat-val">${latest.smm.toFixed(1)} lb</div><div class="muted-text">${smmBadge || 'Preserve!'}</div></div>
      <div class="mini-stat"><div class="mini-stat-label">Body Fat</div><div class="mini-stat-val">${latest.bf.toFixed(1)}%</div><div class="muted-text">${fatMass.toFixed(1)} lb fat</div></div>
    `;

    const startBf = baseline ? Math.max(baseline.bf, goalBf + 0.1) : 27.0;
    const pctDone = Math.max(0, Math.min(100, ((startBf - latest.bf) / Math.max(0.1, startBf - goalBf)) * 100));
    const bfLeft = Math.max(0, latest.bf - goalBf);
    document.getElementById('bar-bf-goal').style.width = `${pctDone}%`;
    document.getElementById('bf-progress-label').textContent = `${latest.bf.toFixed(1)}% → ${goalBf.toFixed(1)}% BF`;
    document.getElementById('bf-remaining-label').textContent =
      bfLeft === 0 ? 'Goal Reached! 🎉' : `${bfLeft.toFixed(1)}% BF to go (~${Math.max(0, latest.weight - estGoalWeight).toFixed(1)} lb fat)`;

    // Sparkline if >= 2 scans
    const chartWrap = document.getElementById('inbody-chart-wrap');
    if (scans.length >= 2) {
      chartWrap.hidden = false;
      const W = 280, H = 74, pad = 12;
      const bfs = scans.map((s) => s.bf);
      const minV = Math.min(...bfs, goalBf) - 1;
      const maxV = Math.max(...bfs) + 1;
      const pts = scans.map((s, idx) => {
        const x = pad + (idx / (scans.length - 1)) * (W - pad * 2);
        const y = H - pad - ((s.bf - minV) / Math.max(0.5, maxV - minV)) * (H - pad * 2);
        return { x, y, s };
      });
      const goalY = H - pad - ((goalBf - minV) / Math.max(0.5, maxV - minV)) * (H - pad * 2);
      const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      document.getElementById('inbody-sparkline').innerHTML = `
        <svg viewBox="0 0 ${W} ${H}" width="100%" height="74" aria-label="Body fat trend chart">
          <line x1="${pad}" y1="${goalY.toFixed(1)}" x2="${W - pad}" y2="${goalY.toFixed(1)}" stroke="var(--primary)" stroke-dasharray="4 3" stroke-width="1.2" opacity="0.65"/>
          <polyline fill="none" stroke="var(--sky)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${poly}"/>
          ${pts.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="var(--primary)"><title>${p.s.date}: ${p.s.bf}% BF (${p.s.weight} lb)</title></circle>`).join('')}
        </svg>
      `;
    } else {
      chartWrap.hidden = true;
    }

    document.getElementById('inbody-history-list').innerHTML = [...scans]
      .reverse()
      .map(
        (s) => `<li class="scan-row">
          <span><strong>${s.date}</strong> · ${s.weight.toFixed(1)} lb · SMM ${s.smm.toFixed(1)} lb · <strong>${s.bf.toFixed(1)}% BF</strong></span>
          ${scans.length > 1 ? `<button class="text-btn" data-delete-scan="${s.id}" aria-label="Delete scan">✕</button>` : '<span class="muted-text">Baseline</span>'}
        </li>`
      )
      .join('');
  }

  // ==================== TAB 2: EXERCISE & WORKOUTS ====================
  function renderExerciseTab() {
    const prof = getActiveProfile();
    const day = ensureDayEntry(prof, ui.selectedDate, ui.selectedDate === getTodayStr());
    const weekly = window.LeanCutAI.computeLocalWeeklySummary(prof, getTodayStr());
    const latestScan = (prof.inbodyScans || []).slice(-1)[0];

    const sub = document.getElementById('exercise-date-subtitle');
    if (sub) {
      sub.textContent = `${formatDateHuman(ui.selectedDate)} · Protect ${latestScan ? `${latestScan.smm.toFixed(1)} lb SMM` : 'muscle mass'} while cutting`;
    }

    const burn = (day.exercises || []).reduce((s, ex) => s + (Number(ex.caloriesBurned) || 0), 0);
    const mins = (day.exercises || []).reduce((s, ex) => s + (Number(ex.minutes) || 0), 0);
    const steps = Number(day.steps || 0);

    document.getElementById('ex-val-burn').textContent = `${Math.round(burn)} kcal`;
    document.getElementById('ex-val-min').textContent = `${Math.round(mins)} min`;
    document.getElementById('ex-val-steps').textContent = steps.toLocaleString();
    document.getElementById('weekly-workout-badge').textContent = `${weekly.workoutDays}/4 workouts (7d)`;

    // Presets
    document.getElementById('exercise-presets-grid').innerHTML = EXERCISE_PRESETS.map(
      (p, idx) => `<button type="button" class="chip" data-preset-ex="${idx}">+ ${escapeHtml(p.name)} (${p.minutes}m)</button>`
    ).join('');

    // Logged exercises list
    const list = day.exercises || [];
    document.getElementById('logged-exercise-count').textContent = `${list.length} exercise${list.length === 1 ? '' : 's'} on ${formatDateHuman(ui.selectedDate)}`;
    const ul = document.getElementById('logged-exercises-list');
    if (!list.length) {
      ul.innerHTML = `<li class="empty-state">No workouts logged for ${formatDateHuman(ui.selectedDate)}. Tap 🎙️ to speak your workout or pick a preset above!</li>`;
    } else {
      ul.innerHTML = list
        .map((ex) => {
          const detailParts = [];
          if (ex.sets) detailParts.push(`${ex.sets}×${ex.reps || 10}${ex.weightLb ? ` @ ${ex.weightLb} lb` : ''}`);
          detailParts.push(`${ex.minutes || 15} min`);
          detailParts.push(`~${ex.caloriesBurned || 0} kcal`);
          return `<li class="logged-item">
            <div class="logged-info">
              <div class="logged-title">
                <span>${ex.type === 'cardio' ? '🏃' : ex.type === 'mobility' ? '🧘' : '🏋️'} ${escapeHtml(ex.name)}</span>
              </div>
              <div class="logged-macros">${detailParts.join(' · ')}</div>
            </div>
            <button class="icon-btn-sm" data-remove-exercise="${ex.id}" aria-label="Remove exercise">✕</button>
          </li>`;
        })
        .join('');
    }
  }

  function logExerciseToSelectedDate(ex) {
    const prof = getActiveProfile();
    const day = ensureDayEntry(prof, ui.selectedDate, ui.selectedDate === getTodayStr());
    day.exercises.push({
      id: uid('ex'),
      name: ex.name,
      type: ex.type || 'strength',
      sets: ex.sets || null,
      reps: ex.reps || null,
      weightLb: ex.weightLb || null,
      minutes: Number(ex.minutes) || 15,
      caloriesBurned: Number(ex.caloriesBurned) || 80
    });
    saveState();
    renderExerciseTab();
    renderDashboard();
    toast(`Logged "${ex.name}" (~${ex.caloriesBurned || 80} kcal)`);
  }

  function formatTimer(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function updateTimerDisplay() {
    const el = document.getElementById('rest-timer-display');
    if (el) el.textContent = formatTimer(ui.timerRemainingSec);
  }

  function playTimerDoneCue() {
    try {
      if (navigator.vibrate) navigator.vibrate([220, 100, 220]);
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 880;
        gain.gain.value = 0.12;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      }
    } catch (_) {}
  }

  async function runAiGenerateWorkout(requestText) {
    const apiKey = getEffectiveApiKey();
    const box = document.getElementById('ai-workout-preview');
    if (!apiKey) {
      toast('Add your free Google AI Studio key in Settings first!');
      openSettingsModal(true);
      return;
    }
    box.hidden = false;
    box.innerHTML = `<p>✨ Building muscle-preserving workout with Gemini...</p>`;
    try {
      const prof = getActiveProfile();
      const { workout, resolvedModel } = await window.LeanCutAI.generateWorkoutWithAI({
        apiKey,
        model: state.aiConfig.model,
        request: requestText,
        profile: prof
      });
      if (resolvedModel && resolvedModel !== state.aiConfig.model) {
        state.aiConfig.model = resolvedModel;
        saveState();
      }
      box.innerHTML = `
        <strong>🏋️ ${escapeHtml(workout.title)}</strong>
        <div class="muted-text">${workout.totalMinutes} min · Est. ${workout.estBurn} kcal burned</div>
        <ul style="margin:4px 0 6px 18px;padding:0;font-size:0.84rem">
          ${workout.exercises.map((e) => `<li><strong>${escapeHtml(e.name)}</strong> — ${e.sets ? `${e.sets}×${e.reps || 10}` : `${e.minutes}m`}${e.cue ? ` (${escapeHtml(e.cue)})` : ''}</li>`).join('')}
        </ul>
        <button type="button" id="btn-log-ai-workout" class="btn btn-primary full-width">+ Log This Workout Today</button>
      `;
      document.getElementById('btn-log-ai-workout')?.addEventListener('click', () => {
        workout.exercises.forEach((ex) => logExerciseToSelectedDate(ex));
        box.hidden = true;
      });
    } catch (err) {
      box.innerHTML = `<div class="status-msg err">${escapeHtml(err.message)}</div>`;
    }
  }

  // ==================== TAB 2: LEADERBOARD ====================
  function renderLeaderboardFilters() {
    const allFoods = getAllFoods();
    const storeWrap = document.getElementById('food-store-filters');
    const storeChips = [{ id: 'all', short: 'All 6 Stores' }, ...Object.values(STORES)];
    storeWrap.innerHTML = storeChips
      .map((s) => `<button class="chip ${ui.foodStore === s.id ? 'active' : ''}" data-food-store="${s.id}">${escapeHtml(s.short)}</button>`)
      .join('');

    const categories = ['all', ...Array.from(new Set(allFoods.map((f) => f.category)))];
    document.getElementById('food-category-filters').innerHTML = categories
      .map((c) => `<button class="chip ${ui.foodCategory === c ? 'active' : ''}" data-food-cat="${escapeHtml(c)}">${c === 'all' ? 'All' : escapeHtml(c)}</button>`)
      .join('');
  }

  function renderLeaderboard() {
    renderLeaderboardFilters();
    const q = ui.foodSearch.trim().toLowerCase();

    let list = getAllFoods().filter((f) => {
      if (ui.foodStore !== 'all' && f.store !== ui.foodStore) return false;
      if (ui.foodCategory !== 'all' && f.category !== ui.foodCategory) return false;
      if (ui.dealsOnly && !f.weeklyDeal) return false;
      if (ui.foodPrep !== 'all' && f.prepMinutes > Number(ui.foodPrep)) return false;
      if (q) {
        const hay = `${f.name} ${f.brand} ${f.category} ${f.store} ${f.dealNote || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (ui.foodSort) {
        case 'costPer30g':
          return (a.costPer30g ?? 999) - (b.costPer30g ?? 999);
        case 'prepMinutes':
          return a.prepMinutes - b.prepMinutes || b.proteinPerDollar - a.proteinPerDollar;
        case 'proteinPerServing':
          return b.proteinPerServing - a.proteinPerServing;
        case 'fiberPerServing':
          return b.fiberPerServing - a.fiberPerServing;
        case 'packagePrice':
          return a.packagePrice - b.packagePrice;
        case 'proteinPerDollar':
        default:
          return b.proteinPerDollar - a.proteinPerDollar;
      }
    });

    document.getElementById('leaderboard-count').textContent = `${list.length} staple${list.length === 1 ? '' : 's'} shown`;
    const container = document.getElementById('leaderboard-container');

    if (!list.length) {
      container.className = 'leaderboard-grid';
      container.innerHTML = `<div class="card empty-state">No grocery items match these filters. Try clearing Weekly Deals or Store filter.</div>`;
      return;
    }

    if (ui.leaderboardView === 'table') {
      container.className = '';
      container.innerHTML = `<div class="table-wrap"><table class="data-table">
        <thead><tr>
          <th>Food</th><th>Store</th><th>Price</th><th>P / $1</th><th>$ / 30g P</th><th>Macros / Srv</th><th>Prep</th><th>Actions</th>
        </tr></thead>
        <tbody>${list
          .map((f) => {
            const st = STORES[f.store] || { short: f.store };
            return `<tr>
              <td>
                <strong>${escapeHtml(f.name)}</strong>
                ${f.weeklyDeal ? ' <span class="badge badge-deal">Weekly Deal</span>' : ''}
                ${f.bestValue ? ' <span class="badge badge-value">Best Value</span>' : ''}
                <div class="muted-text">${escapeHtml(f.brand)} · ${escapeHtml(f.servingDesc)}</div>
              </td>
              <td><span class="store-badge store-${f.store}">${escapeHtml(st.short)}</span></td>
              <td>$${f.packagePrice.toFixed(2)}</td>
              <td><strong>${f.proteinPerDollar.toFixed(1)}g</strong></td>
              <td>${f.costPer30g !== null ? `$${f.costPer30g.toFixed(2)}` : '—'}</td>
              <td>${f.proteinPerServing}g P · ${f.caloriesPerServing} kcal · ${f.fiberPerServing}g F</td>
              <td>${f.prepMinutes}m</td>
              <td>
                <div class="hero-actions">
                  <button class="btn btn-outline-sm" data-log-food="${f.id}">+ Log</button>
                  <button class="btn btn-primary" style="min-height:34px;padding:6px 10px;font-size:0.78rem" data-grocery-food="${f.id}">+ Cart</button>
                </div>
              </td>
            </tr>`;
          })
          .join('')}</tbody>
      </table></div>`;
      return;
    }

    container.className = 'leaderboard-grid';
    container.innerHTML = list
      .map((f) => {
        const st = STORES[f.store] || { short: f.store };
        return `<article class="food-card ${f.weeklyDeal ? 'is-deal' : ''}">
          <div class="food-top">
            <div>
              <div class="food-badges">
                <span class="store-badge store-${f.store}">${escapeHtml(st.short)}</span>
                ${f.weeklyDeal ? '<span class="badge badge-deal">🏷️ Weekly Deal</span>' : ''}
                ${f.bestValue ? '<span class="badge badge-value">★ Best Value</span>' : ''}
              </div>
              <div class="food-title">${escapeHtml(f.name)}</div>
              <div class="food-brand">${escapeHtml(f.brand)} · $${f.packagePrice.toFixed(2)} (${escapeHtml(f.packageSize)})</div>
            </div>
            <div class="ppd-pill">
              <strong>${f.proteinPerDollar.toFixed(1)}g</strong>
              <span>Prot / $1</span>
            </div>
          </div>

          <div class="food-metrics">
            <div class="fm-item"><strong>${f.costPer30g !== null ? `$${f.costPer30g.toFixed(2)}` : '—'}</strong><span>$/30g P</span></div>
            <div class="fm-item"><strong>${f.proteinPerServing}g</strong><span>Protein</span></div>
            <div class="fm-item"><strong>${f.caloriesPerServing}</strong><span>kcal</span></div>
            <div class="fm-item"><strong>${f.fiberPerServing}g · ${f.prepMinutes}m</strong><span>Fib · Prep</span></div>
          </div>

          <div class="food-note">Srv: ${escapeHtml(f.servingDesc)} ($${f.costPerServing.toFixed(2)})${f.dealNote ? ` — ${escapeHtml(f.dealNote)}` : ''}</div>

          <div class="food-actions">
            <button class="btn btn-outline-sm" data-log-food="${f.id}">+ Log 1 Srv</button>
            <button class="btn btn-primary" data-grocery-food="${f.id}">+ Grocery List</button>
          </div>
        </article>`;
      })
      .join('');
  }

  // ==================== TAB 3: QUICK MEALS ====================
  function renderMealFilters() {
    const allMeals = getAllMeals();
    const storeChips = [{ id: 'all', short: 'All Stores' }, ...Object.values(STORES)];
    document.getElementById('meal-store-filters').innerHTML = storeChips
      .map((s) => `<button class="chip ${ui.mealStore === s.id ? 'active' : ''}" data-meal-store="${s.id}">${escapeHtml(s.short)}</button>`)
      .join('');

    const cats = ['all', ...Array.from(new Set(allMeals.map((m) => m.category)))];
    document.getElementById('meal-category-filters').innerHTML = cats
      .map((c) => `<button class="chip ${ui.mealCategory === c ? 'active' : ''}" data-meal-cat="${escapeHtml(c)}">${c === 'all' ? 'All Styles' : escapeHtml(c)}</button>`)
      .join('');
  }

  function renderMealsTab() {
    renderMealFilters();
    const q = ui.mealSearch.trim().toLowerCase();

    const filtered = getAllMeals().filter((m) => {
      if (m.prepMinutes > ui.mealPrepMax) return false;
      if (ui.mealStore !== 'all' && !(m.stores || []).includes(ui.mealStore)) return false;
      if (ui.mealCategory !== 'all' && m.category !== ui.mealCategory) return false;
      if (q) {
        const hay = `${m.name} ${m.description} ${m.category} ${(m.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const container = document.getElementById('meals-container');
    if (!filtered.length) {
      container.innerHTML = `<div class="card empty-state">No quick meals match your current filters.</div>`;
      return;
    }

    container.innerHTML = filtered
      .map((m) => {
        const storeBadges = (m.stores || [])
          .map((sid) => `<span class="store-badge store-${sid}">${escapeHtml(STORES[sid]?.short || sid)}</span>`)
          .join('');
        return `<article class="meal-card">
          <div class="meal-header">
            <div>
              <div class="food-badges">${storeBadges}</div>
              <h3 class="food-title">${escapeHtml(m.name)}</h3>
            </div>
            <span class="meal-prep-badge">⏱ ${m.prepMinutes} min</span>
          </div>

          <p class="muted-text">${escapeHtml(m.description)}</p>

          <div class="meal-macros-bar">
            <div class="fm-item"><strong>${m.protein}g</strong><span>Protein</span></div>
            <div class="fm-item"><strong>${m.calories}</strong><span>kcal</span></div>
            <div class="fm-item"><strong>${m.fiber}g</strong><span>Fiber</span></div>
            <div class="fm-item"><strong>$${m.estCost.toFixed(2)}</strong><span>Est. Cost</span></div>
          </div>

          <details class="meal-details">
            <summary>View ingredients &amp; ${m.prepMinutes}-min steps</summary>
            <div class="meal-steps-box">
              <strong>Ingredients:</strong>
              <ul>${(m.ingredients || []).map((i) => `<li>${escapeHtml(i.name)} (${escapeHtml(i.qty || '1')}) — <em>${escapeHtml(STORES[i.store]?.short || i.store)}</em></li>`).join('')}</ul>
              <strong>Steps:</strong>
              <ol>${(m.steps || []).map((st) => `<li>${escapeHtml(st)}</li>`).join('')}</ol>
            </div>
          </details>

          <div class="meal-actions">
            <button class="btn btn-primary" data-log-meal="${m.id}">+ Log Today</button>
            <button class="btn btn-outline-sm" data-grocery-meal="${m.id}">+ Add Ingredients</button>
          </div>
        </article>`;
      })
      .join('');
  }

  // ==================== TAB 4: GROCERY LIST ====================
  function renderGroceryTab() {
    const prof = getActiveProfile();
    const list = prof.groceryList || [];
    const unchecked = list.filter((i) => !i.checked);
    const estTotal = unchecked.reduce((sum, i) => sum + (Number(i.estPrice) || 0), 0);

    document.getElementById('grocery-summary-text').textContent =
      `${unchecked.length} remaining (${list.length - unchecked.length} checked) · Est. remaining basket: $${estTotal.toFixed(2)}`;

    // Store focus chips
    const storeFilterEl = document.getElementById('grocery-store-filters');
    const chips = [{ id: 'all', short: 'All Stores' }, ...Object.values(STORES)];
    storeFilterEl.innerHTML = chips
      .map((s) => {
        const cnt = s.id === 'all' ? unchecked.length : unchecked.filter((i) => i.store === s.id).length;
        return `<button class="chip ${ui.groceryStoreFilter === s.id ? 'active' : ''}" data-grocery-filter="${s.id}">${escapeHtml(s.short)}${cnt ? ` (${cnt})` : ''}</button>`;
      })
      .join('');

    // Populate add-item store select if empty
    const sel = document.getElementById('grocery-item-store');
    if (sel && !sel.options.length) {
      sel.innerHTML = Object.values(STORES)
        .map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`)
        .join('');
    }

    const groupsEl = document.getElementById('grocery-groups');
    const storesToRender =
      ui.groceryStoreFilter === 'all'
        ? Object.values(STORES)
        : [STORES[ui.groceryStoreFilter]].filter(Boolean);

    const renderedCards = storesToRender
      .map((store) => {
        const items = list
          .filter((i) => i.store === store.id)
          .sort((a, b) => Number(a.checked) - Number(b.checked));

        if (ui.groceryStoreFilter === 'all' && !items.length) return '';

        const checkedCount = items.filter((i) => i.checked).length;
        return `<section class="store-group-card">
          <div class="store-group-header">
            <div>
              <span class="store-badge store-${store.id}">${escapeHtml(store.name)}</span>
              <div class="store-location">${escapeHtml(store.location)}</div>
            </div>
            <span class="badge badge-muted">${checkedCount}/${items.length}</span>
          </div>
          ${
            !items.length
              ? `<p class="empty-state">No items for ${escapeHtml(store.short)} yet.</p>`
              : `<ul class="grocery-items-list">${items
                  .map(
                    (item) => `<li class="grocery-row ${item.checked ? 'checked' : ''}">
                      <label class="grocery-check-label">
                        <input type="checkbox" ${item.checked ? 'checked' : ''} data-toggle-grocery="${item.id}">
                        <div>
                          <div class="grocery-name">${escapeHtml(item.name)}</div>
                          <div class="grocery-meta">${escapeHtml(item.qty || '1')}${item.estPrice ? ` · ~$${Number(item.estPrice).toFixed(2)}` : ''}</div>
                        </div>
                      </label>
                      <button class="icon-btn-sm" data-delete-grocery="${item.id}" aria-label="Remove item">✕</button>
                    </li>`
                  )
                  .join('')}</ul>`
          }
        </section>`;
      })
      .filter(Boolean);

    groupsEl.innerHTML = renderedCards.length
      ? renderedCards.join('')
      : `<div class="card empty-state">Your grocery list is empty! Add ingredients from <strong>Quick Meals</strong>, tap <strong>+ Grocery List</strong> in the Leaderboard, or add a custom item above.</div>`;
  }

  function addGroceryItem({ name, store, qty, estPrice }) {
    const prof = getActiveProfile();
    const targetStore = STORES[store] ? store : 'aldi';
    const existing = prof.groceryList.find(
      (i) => i.store === targetStore && i.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      existing.checked = false;
      if (qty && existing.qty !== qty) existing.qty = `${existing.qty} + ${qty}`;
    } else {
      prof.groceryList.push({
        id: uid('g'),
        name,
        store: targetStore,
        qty: qty || '1',
        estPrice: Number(estPrice) || 0,
        checked: false
      });
    }
    saveState();
    renderHeader();
  }

  // ==================== TAB 5: AI COACH ====================
  function hasDemoWeek(prof) {
    return Object.values(prof.logsByDate || {}).some((d) => d && d._isDemo);
  }

  function toggleDemoWeek() {
    const prof = getActiveProfile();
    if (hasDemoWeek(prof)) {
      Object.keys(prof.logsByDate).forEach((k) => {
        if (prof.logsByDate[k]?._isDemo) delete prof.logsByDate[k];
      });
      saveState();
      renderDashboard();
      renderCoachTab();
      toast('Removed sample 7-day demo week.');
      return;
    }

    const today = getTodayStr();
    const demoDays = [
      {
        offset: -6,
        meals: ['morning-whey-anchor', 'egg-white-scramble-toast', 'savory-yogurt-cottage-bowl', 'tirupati-moong-dal-bowl'],
        checkIn: { energy: 4, hunger: 4, digestion: 5, sleep: 4, workout: 'Lifting', symptoms: ['Feeling Great'], notes: 'Solid start to the week, hit protein cleanly.' }
      },
      {
        offset: -5,
        meals: ['morning-whey-anchor', 'black-bean-egg-burrito-bowl', 'paneer-bhurji-10min', 'desk-saver-string-yogurt-psyllium'],
        checkIn: { energy: 3, hunger: 4, digestion: 2, sleep: 3, workout: 'Steps 8k+', symptoms: ['Bloating', 'Gas'], notes: 'Black beans + psyllium + late paneer felt heavy.' }
      },
      {
        offset: -4,
        meals: ['morning-whey-anchor', 'egg-cottage-high-fiber-wrap', 'masala-tofu-edamame-bowl', 'chia-whey-overnight-cup'],
        checkIn: { energy: 5, hunger: 5, digestion: 4, sleep: 4, workout: 'Lifting', symptoms: ['Feeling Great', 'Muscle Soreness'], notes: 'Tofu + edamame sat much lighter than paneer.' }
      },
      {
        offset: -3,
        meals: ['morning-whey-anchor', 'savory-yogurt-cottage-bowl', 'tirupati-moong-dal-bowl'],
        checkIn: { energy: 2, hunger: 2, digestion: 4, sleep: 3, workout: 'Cardio', symptoms: ['Low Energy', 'Afternoon Crash', 'High Hunger / Cravings'], notes: 'Busy workday — missed dinner protein and craved snacks at 9pm.' }
      },
      {
        offset: -2,
        meals: ['morning-whey-anchor', 'egg-white-scramble-toast', 'egg-cottage-high-fiber-wrap', 'desk-saver-string-yogurt-psyllium'],
        checkIn: { energy: 4, hunger: 5, digestion: 3, sleep: 4, workout: 'Lifting', symptoms: ['Bloating'], notes: 'Hit 40g fiber quickly; need more water with psyllium.' }
      },
      {
        offset: -1,
        meals: ['morning-whey-anchor', 'paneer-bhurji-10min', 'chia-whey-overnight-cup', 'savory-yogurt-cottage-bowl'],
        checkIn: { energy: 4, hunger: 4, digestion: 4, sleep: 5, workout: 'Steps 8k+', symptoms: ['Feeling Great'], notes: 'Good recovery sleep, steady energy all afternoon.' }
      }
    ];

    demoDays.forEach((d) => {
      const dateStr = window.LeanCutAI.shiftDateStr(today, d.offset);
      if (prof.logsByDate[dateStr] && !prof.logsByDate[dateStr]._isDemo && (prof.logsByDate[dateStr].meals || []).length > 1) {
        return; // Preserve user's real logged day
      }
      const mealEntries = d.meals
        .map((mid) => mealsData.find((m) => m.id === mid))
        .filter(Boolean)
        .map((m) => ({
          id: uid('demo'),
          name: m.name,
          protein: m.protein,
          calories: m.calories,
          fiber: m.fiber,
          cost: m.estCost,
          servings: 1,
          isAnchor: m.id === 'morning-whey-anchor'
        }));
      prof.logsByDate[dateStr] = {
        _isDemo: true,
        meals: mealEntries,
        checkIn: d.checkIn
      };
    });

    saveState();
    renderDashboard();
    renderCoachTab();
    toast('Loaded 6 sample days (meals + symptoms) for AI weekly testing!');
  }

  function renderCoachTab() {
    const prof = getActiveProfile();
    const apiKey = getEffectiveApiKey();
    const model = state.aiConfig.model || 'gemini-flash-latest';

    const statusEl = document.getElementById('ai-connection-status');
    const quickSetup = document.getElementById('ai-quick-setup');
    const modelPill = document.getElementById('chat-model-pill');

    if (apiKey) {
      const masked = `${apiKey.slice(0, 6)}••••${apiKey.slice(-4)}`;
      statusEl.textContent = `🟢 Connected (${masked}${prof.aiKeyOverride ? ' · Profile Key' : ' · Shared Key'}) — Active model: ${model}`;
      quickSetup.hidden = true;
      modelPill.textContent = `Model: ${model} · Context: ${prof.name} (7-day logs + symptoms)`;
    } else {
      statusEl.textContent = 'Connect your free Google AI Studio key to unlock weekly analysis, symptom Q&A, meal planning, and AI food logging.';
      quickSetup.hidden = false;
      modelPill.textContent = 'Model: Not connected (enter key above or in Settings)';
    }

    // Demo week toggle label
    const demoBtn = document.getElementById('btn-toggle-demo-week');
    demoBtn.textContent = hasDemoWeek(prof) ? '🧹 Clear Demo Week' : '🧪 Load Sample 7-Day Week';

    // Offline local insights
    const w = window.LeanCutAI.computeLocalWeeklySummary(prof, ui.selectedDate);
    const topSymStr = w.topSymptoms.length
      ? w.topSymptoms.slice(0, 2).map(([s, c]) => `${s} (${c}x)`).join(', ')
      : 'None logged yet';

    document.getElementById('local-weekly-insights').innerHTML = `
      <div class="mini-stat"><div class="mini-stat-label">Logged Days (7d)</div><div class="mini-stat-val">${w.loggedDays} / 7</div><div class="muted-text">${w.proteinHitDays} hit protein</div></div>
      <div class="mini-stat"><div class="mini-stat-label">Avg Intake</div><div class="mini-stat-val">${w.avgProtein}g P · ${w.avgFiber}g F</div><div class="muted-text">${w.avgCalories} kcal · $${w.avgCost.toFixed(2)}/d</div></div>
      <div class="mini-stat"><div class="mini-stat-label">Check-Ins (7d)</div><div class="mini-stat-val">${w.checkinDays} logged</div><div class="muted-text">Energy ${w.avgEnergy ?? '—'}/5 · Gut ${w.avgDigestion ?? '—'}/5</div></div>
      <div class="mini-stat"><div class="mini-stat-label">Top Symptoms</div><div class="mini-stat-val" style="font-size:0.86rem">${escapeHtml(topSymStr)}</div><div class="muted-text">Sent automatically to AI</div></div>
    `;

    // Chat messages
    const chatBox = document.getElementById('ai-chat-messages');
    const history = prof.aiChatHistory || [];
    if (!history.length) {
      chatBox.innerHTML = `<div class="chat-bubble assistant">
        <h4>👋 Hey ${escapeHtml(prof.name)}!</h4>
        <p>I automatically read your <strong>last 7 days of logged meals</strong>, <strong>daily symptoms &amp; energy check-ins</strong>, <strong>InBody body-fat goal</strong>, and <strong>St. Louis grocery deals</strong>.</p>
        <p>Tap one of the quick actions above—like <strong>Analyze Past Week &amp; Symptoms</strong> or <strong>Symptom Detective</strong>—or ask me anything below.</p>
      </div>`;
    } else {
      chatBox.innerHTML = history
        .map((msg) => {
          const content =
            msg.role === 'user'
              ? `<p>${escapeHtml(msg.text)}</p>`
              : window.LeanCutAI.renderMarkdown(msg.text);
          return `<div class="chat-bubble ${msg.role}">${content}</div>`;
        })
        .join('');
      chatBox.scrollTop = chatBox.scrollHeight;
    }
  }

  async function runAiChatTurn(promptText) {
    if (ui.aiBusy) return;
    const apiKey = getEffectiveApiKey();
    if (!apiKey) {
      toast('Add your free Google AI Studio key first!');
      openSettingsModal(true);
      return;
    }

    const prof = getActiveProfile();
    const priorHistory = [...(prof.aiChatHistory || [])];
    prof.aiChatHistory.push({ role: 'user', text: promptText, ts: Date.now() });
    saveState();
    renderCoachTab();

    const chatBox = document.getElementById('ai-chat-messages');
    const loadingEl = document.createElement('div');
    loadingEl.className = 'chat-bubble assistant';
    loadingEl.innerHTML = `<p>✨ Analyzing your 7-day logs, symptoms &amp; St. Louis store deals...</p>`;
    chatBox.appendChild(loadingEl);
    chatBox.scrollTop = chatBox.scrollHeight;

    ui.aiBusy = true;
    document.getElementById('btn-ai-send').disabled = true;

    try {
      const res = await window.LeanCutAI.sendCoachMessage({
        apiKey,
        model: state.aiConfig.model,
        profile: prof,
        foods: getAllFoods(),
        meals: getAllMeals(),
        selectedDate: ui.selectedDate,
        history: priorHistory,
        userPrompt: promptText
      });

      if (res.resolvedModel && res.resolvedModel !== state.aiConfig.model) {
        state.aiConfig.model = res.resolvedModel;
      }
      prof.aiChatHistory.push({ role: 'assistant', text: res.text, ts: Date.now() });
      saveState();
      renderCoachTab();
      if (ui.ttsEnabled) window.LeanCutAI.speakText(res.text);
    } catch (err) {
      prof.aiChatHistory.push({
        role: 'assistant',
        text: `**Could not reach Gemini:** ${err.message}\n\nCheck your API key or model in **Settings → AI Studio Key**.`,
        ts: Date.now()
      });
      saveState();
      renderCoachTab();
    } finally {
      ui.aiBusy = false;
      document.getElementById('btn-ai-send').disabled = false;
    }
  }

  // ==================== MODALS: LOG MEAL, INBODY, PROFILES, SETTINGS ====================
  function openLogModal(initialSubTab = 'presets') {
    document.getElementById('log-modal-date').textContent = formatDateHuman(ui.selectedDate);
    switchLogSubTab(initialSubTab);
    renderModalMealPresets();
    document.getElementById('ai-parse-result').hidden = true;
    document.getElementById('modal-log-meal').showModal();
  }

  function switchLogSubTab(subTab) {
    document.querySelectorAll('.modal-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.logTab === subTab);
    });
    document.querySelectorAll('.log-subpanel').forEach((panel) => {
      const match = panel.id === `log-tab-${subTab}`;
      panel.hidden = !match;
      panel.classList.toggle('active', match);
    });
  }

  function renderModalMealPresets(filter = '') {
    const q = filter.trim().toLowerCase();
    const list = getAllMeals().filter((m) => !q || `${m.name} ${m.description}`.toLowerCase().includes(q));
    document.getElementById('modal-meal-list').innerHTML = list
      .map(
        (m) => `<div class="modal-meal-row">
          <div>
            <strong>${escapeHtml(m.name)}</strong>
            <div class="muted-text">${m.protein}g P · ${m.calories} kcal · ${m.fiber}g F · $${m.estCost.toFixed(2)} · ${m.prepMinutes}m</div>
          </div>
          <button class="btn btn-primary" data-modal-log-meal="${m.id}">+ Log</button>
        </div>`
      )
      .join('');
  }

  // ==================== VOICE & AI AUTO-LOGGERS ====================
  function setVoiceStatus(label, variant = 'muted') {
    const pill = document.getElementById('voice-status-pill');
    if (!pill) return;
    pill.textContent = label;
    pill.className = `badge badge-${variant}`;
  }

  function attachVoiceButton(btnId, inputId, { onFinal, onAudioFallback } = {}) {
    const btn = document.getElementById(btnId);
    const input = document.getElementById(inputId);
    if (!btn || !input) return;

    btn.addEventListener('click', async () => {
      if (btn.classList.contains('listening')) {
        window.LeanCutAI.stopVoice();
        btn.classList.remove('listening');
        setVoiceStatus('Ready', 'muted');
        return;
      }

      btn.classList.add('listening');
      setVoiceStatus('🎙️ Listening...', 'deal');
      toast('Listening... speak now (tap mic again to stop)');

      const res = await window.LeanCutAI.startVoiceCapture({
        onInterim: (text) => {
          input.value = text;
        },
        onFinalText: (text) => {
          input.value = text;
          btn.classList.remove('listening');
          setVoiceStatus('✨ Processing...', 'success');
          if (onFinal) onFinal(text);
        },
        onAudioBlob: async (blob) => {
          btn.classList.remove('listening');
          setVoiceStatus('✨ Transcribing...', 'success');
          if (onAudioFallback) {
            await onAudioFallback(blob);
          } else {
            toast('Voice recording captured.');
          }
        },
        onError: (msg) => {
          btn.classList.remove('listening');
          setVoiceStatus('Ready', 'muted');
          toast(msg);
        },
        onEnd: () => {
          btn.classList.remove('listening');
          if (document.getElementById('voice-status-pill')?.textContent === '🎙️ Listening...') {
            setVoiceStatus('Ready', 'muted');
          }
        }
      });

      if (!res || !res.started) {
        btn.classList.remove('listening');
        setVoiceStatus('Ready', 'muted');
      }
    });
  }

  async function runSmartAutoLog({ utterance = '', audioBlob = null, feedbackElId = 'smart-voice-feedback', inputElId = 'smart-voice-input' }) {
    const cleanText = utterance.trim();
    if (!cleanText && !audioBlob) {
      toast('Say or type what you ate, trained, felt, or need to buy!');
      return;
    }

    const feedback = document.getElementById(feedbackElId) || document.getElementById('smart-voice-feedback');
    const submitBtn = document.getElementById('btn-smart-autolog');
    const apiKey = getEffectiveApiKey();

    if (!apiKey) {
      const q = cleanText.toLowerCase();
      // Local quick navigation even without API key
      if (/\b(open|go to|show)\b.*\b(exercise|workout)\b/.test(q)) { switchTab('exercise'); toast('Opened Exercise'); return; }
      if (/\b(open|go to|show)\b.*\b(grocery|shop)\b/.test(q)) { switchTab('grocery'); toast('Opened Grocery'); return; }
      if (/\b(open|go to|show)\b.*\b(meal|food|deal|leaderboard)\b/.test(q)) { switchTab('food'); toast('Opened Food & Deals'); return; }
      if (/\b(open|go to|show)\b.*\b(coach|ai)\b/.test(q)) { switchTab('coach'); toast('Opened AI Coach'); return; }

      const localMeal = getAllMeals().find((m) => q && (m.name.toLowerCase().includes(q) || q.includes(m.name.toLowerCase().split(':')[0].slice(0, 14))));
      feedback.hidden = false;
      feedback.className = 'smart-feedback err';
      feedback.innerHTML = `
        <div class="smart-feedback-row">
          <span>🔑 Connect your free Google AI Studio key to auto-lookup any food, workout, symptom, or grocery item automatically.</span>
          <button type="button" class="btn btn-primary btn-fb-open-key" style="min-height:32px;padding:4px 10px;font-size:0.78rem">Add Free Key</button>
        </div>
        ${localMeal ? `<div class="smart-feedback-row"><span>Matched local meal: <strong>${escapeHtml(localMeal.name)}</strong> (${localMeal.protein}g P)</span><button type="button" class="btn btn-outline-sm btn-fb-local-log">Log Locally</button></div>` : ''}
      `;
      feedback.querySelector('.btn-fb-open-key')?.addEventListener('click', () => {
        document.getElementById('modal-voice-command')?.close();
        openSettingsModal(true);
      });
      feedback.querySelector('.btn-fb-local-log')?.addEventListener('click', () => {
        logMealEntryToSelectedDate({
          name: localMeal.name,
          protein: localMeal.protein,
          calories: localMeal.calories,
          fiber: localMeal.fiber,
          cost: localMeal.estCost
        });
        feedback.hidden = true;
      });
      setVoiceStatus('Need AI Key', 'deal');
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    setVoiceStatus('✨ AI Looking Up...', 'success');
    feedback.hidden = false;
    feedback.className = 'smart-feedback';
    feedback.innerHTML = `<span>✨ Gemini is looking up nutrition, workouts, prices &amp; logging automatically...</span>`;

    try {
      let audioBase64 = null;
      let audioMimeType = null;
      if (audioBlob) {
        audioBase64 = await window.LeanCutAI.blobToBase64(audioBlob);
        audioMimeType = audioBlob.type || 'audio/webm';
      }

      const prof = getActiveProfile();
      const { result, resolvedModel } = await window.LeanCutAI.parseSmartLogInput({
        apiKey,
        model: state.aiConfig.model,
        utterance: cleanText,
        profile: prof,
        foods: getAllFoods(),
        meals: getAllMeals(),
        audioBase64,
        audioMimeType
      });

      if (resolvedModel && resolvedModel !== state.aiConfig.model) {
        state.aiConfig.model = resolvedModel;
      }

      const inpEl = document.getElementById(inputElId);
      if (inpEl && result.transcript) inpEl.value = '';

      // Snapshot for 1-tap Undo
      const dateStr = ui.selectedDate;
      const day = ensureDayEntry(prof, dateStr, dateStr === getTodayStr());
      const prevDaySnapshot = JSON.parse(JSON.stringify(day));
      const prevGrocery = JSON.parse(JSON.stringify(prof.groceryList));
      const prevScans = JSON.parse(JSON.stringify(prof.inbodyScans));

      const loggedSummaries = [];

      // 1. Auto-log meals
      (result.meals || []).forEach((m) => {
        day.meals.push({
          id: uid('ai'),
          name: m.name,
          protein: m.protein,
          calories: m.calories,
          fiber: m.fiber,
          cost: m.cost,
          servings: 1,
          isAnchor: false
        });
        loggedSummaries.push(`🍽️ ${m.name} (${m.protein}g P · ${m.calories} kcal · ${m.fiber}g F · $${m.cost.toFixed(2)})`);
      });

      // 2. Auto-log exercises
      (result.exercises || []).forEach((ex) => {
        day.exercises.push({
          id: uid('ex'),
          name: ex.name,
          type: ex.type || 'strength',
          sets: ex.sets || null,
          reps: ex.reps || null,
          weightLb: ex.weightLb || null,
          minutes: ex.minutes || 15,
          caloriesBurned: ex.caloriesBurned || 80
        });
        const det = ex.sets ? `${ex.sets}×${ex.reps || 10}${ex.weightLb ? `@${ex.weightLb}lb` : ''}` : `${ex.minutes}m`;
        loggedSummaries.push(`🏋️ ${ex.name} (${det}, ~${ex.caloriesBurned} kcal)`);
      });

      // 3. Auto-log steps
      if (result.steps) {
        day.steps = result.steps;
        loggedSummaries.push(`👟 ${result.steps.toLocaleString()} steps`);
      }

      // 4. Auto-add groceries
      (result.groceries || []).forEach((g) => {
        addGroceryItem(g);
        loggedSummaries.push(`🛒 ${g.name} → ${STORES[g.store]?.short || g.store} (~$${g.estPrice.toFixed(2)})`);
      });

      // 5. Auto-update daily symptoms & check-in
      if (result.checkIn) {
        if (!day.checkIn) {
          day.checkIn = { energy: 0, hunger: 0, digestion: 0, sleep: 0, workout: '', symptoms: [], notes: '' };
        }
        const ci = result.checkIn;
        if (ci.energy) day.checkIn.energy = ci.energy;
        if (ci.hunger) day.checkIn.hunger = ci.hunger;
        if (ci.digestion) day.checkIn.digestion = ci.digestion;
        if (ci.sleep) day.checkIn.sleep = ci.sleep;
        if (ci.workout) day.checkIn.workout = ci.workout;
        if (ci.symptoms && ci.symptoms.length) {
          day.checkIn.symptoms = Array.from(new Set([...(day.checkIn.symptoms || []), ...ci.symptoms]));
        }
        if (ci.notes) {
          day.checkIn.notes = day.checkIn.notes ? `${day.checkIn.notes}; ${ci.notes}` : ci.notes;
        }
        loggedSummaries.push(`🩺 Check-in updated${ci.symptoms?.length ? ` (${ci.symptoms.join(', ')})` : ''}`);
      }

      // 6. Auto-log InBody scan if mentioned
      if (result.inbody && result.inbody.weight) {
        const latest = prof.inbodyScans[prof.inbodyScans.length - 1];
        prof.inbodyScans.push({
          id: uid('scan'),
          date: dateStr,
          weight: result.inbody.weight,
          smm: result.inbody.smm || latest?.smm || 65.9,
          bf: result.inbody.bf || latest?.bf || 27.0
        });
        loggedSummaries.push(`⚖️ InBody logged (${result.inbody.weight} lb${result.inbody.bf ? `, ${result.inbody.bf}% BF` : ''})`);
      }

      // 7. Voice navigation
      if (result.navigateTab) {
        switchTab(result.navigateTab);
        loggedSummaries.push(`📍 Opened ${result.navigateTab}`);
        document.getElementById('modal-voice-command')?.close();
      }

      if (!loggedSummaries.length) {
        feedback.className = 'smart-feedback err';
        feedback.innerHTML = `<span>Could not detect a meal, workout, symptom, or grocery item in "${escapeHtml(result.transcript || cleanText)}".</span>`;
        setVoiceStatus('Ready', 'muted');
        return;
      }

      ui.lastAutoLogUndo = () => {
        const p = getActiveProfile();
        p.logsByDate[dateStr] = prevDaySnapshot;
        p.groceryList = prevGrocery;
        p.inbodyScans = prevScans;
        saveState();
        renderAll();
        feedback.hidden = true;
        toast('Undid AI auto-log');
      };

      saveState();
      renderAll();
      setVoiceStatus('Logged ✓', 'success');

      feedback.className = 'smart-feedback ok';
      feedback.innerHTML = `
        <div class="smart-feedback-row">
          <strong>✓ Auto-logged from "${escapeHtml(result.transcript || cleanText)}"</strong>
          <button type="button" class="btn btn-outline-sm btn-undo-autolog">↺ Undo</button>
        </div>
        <div class="smart-feedback-tags">${loggedSummaries.map((s) => `<span class="badge badge-success">${escapeHtml(s)}</span>`).join('')}</div>
        ${result.dietWarning ? `<div class="status-msg err">⚠️ Diet check: ${escapeHtml(result.dietWarning)}</div>` : ''}
      `;
      feedback.querySelector('.btn-undo-autolog')?.addEventListener('click', () => {
        if (ui.lastAutoLogUndo) ui.lastAutoLogUndo();
      });
      toast(`Auto-logged ${loggedSummaries.length} item${loggedSummaries.length === 1 ? '' : 's'}!`);
    } catch (err) {
      feedback.className = 'smart-feedback err';
      feedback.innerHTML = `<span>AI Auto-Log failed: ${escapeHtml(err.message)}</span>`;
      setVoiceStatus('Error', 'deal');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async function runAiAddFood(queryText) {
    const q = (queryText || '').trim();
    if (!q) return toast('Enter or speak a grocery item name first.');
    const apiKey = getEffectiveApiKey();
    if (!apiKey) {
      toast('Add your free Google AI Studio key in Settings first!');
      openSettingsModal(true);
      return;
    }

    const btn = document.getElementById('btn-ai-add-food');
    btn.disabled = true;
    btn.textContent = '✨ Researching...';
    try {
      const prof = getActiveProfile();
      const { food, resolvedModel } = await window.LeanCutAI.lookupGroceryFoodWithAI({
        apiKey,
        model: state.aiConfig.model,
        query: q,
        profile: prof
      });
      if (resolvedModel && resolvedModel !== state.aiConfig.model) state.aiConfig.model = resolvedModel;

      prof.customFoods.unshift(food);
      saveState();
      document.getElementById('ai-food-input').value = '';
      renderLeaderboard();
      const ppd = ((food.proteinPerServing * food.servingsPerPackage) / food.packagePrice).toFixed(1);
      toast(`Added "${food.name}" ($${food.packagePrice.toFixed(2)}, ${ppd}g P/$1) to Leaderboard!`);
      if (food.dietWarning) toast(`⚠️ Diet note: ${food.dietWarning}`);
    } catch (err) {
      toast(`AI food lookup failed: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ AI Auto-Add';
    }
  }

  async function runAiBuildMeal(queryText) {
    const q = (queryText || '').trim();
    if (!q) return toast('Enter or speak a dish name first.');
    const apiKey = getEffectiveApiKey();
    if (!apiKey) {
      toast('Add your free Google AI Studio key in Settings first!');
      openSettingsModal(true);
      return;
    }

    const btn = document.getElementById('btn-ai-add-meal');
    btn.disabled = true;
    btn.textContent = '✨ Building...';
    try {
      const prof = getActiveProfile();
      const { meal, resolvedModel } = await window.LeanCutAI.generateQuickMealWithAI({
        apiKey,
        model: state.aiConfig.model,
        query: q,
        profile: prof
      });
      if (resolvedModel && resolvedModel !== state.aiConfig.model) state.aiConfig.model = resolvedModel;

      prof.customMeals.unshift(meal);
      saveState();
      document.getElementById('ai-meal-build-input').value = '';
      renderMealsTab();
      toast(`Created "${meal.name}" (${meal.protein}g P, ${meal.calories} kcal, ${meal.prepMinutes}m)!`);
    } catch (err) {
      toast(`AI meal builder failed: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ AI Build Meal';
    }
  }

  async function runAiAddGroceries(text) {
    const q = (text || '').trim();
    if (!q) return toast('Speak or type grocery items first.');
    const apiKey = getEffectiveApiKey();
    if (!apiKey) {
      toast('Add your free Google AI Studio key in Settings first!');
      openSettingsModal(true);
      return;
    }

    const btn = document.getElementById('btn-ai-grocery');
    btn.disabled = true;
    btn.textContent = '✨ Sorting...';
    try {
      const prof = getActiveProfile();
      const { items, resolvedModel } = await window.LeanCutAI.parseGroceryItemsWithAI({
        apiKey,
        model: state.aiConfig.model,
        text: q,
        profile: prof
      });
      if (resolvedModel && resolvedModel !== state.aiConfig.model) state.aiConfig.model = resolvedModel;

      if (!items.length) throw new Error('No grocery items detected.');
      items.forEach((item) => addGroceryItem(item));
      document.getElementById('ai-grocery-input').value = '';
      renderGroceryTab();
      toast(`AI sorted & added ${items.length} item${items.length === 1 ? '' : 's'} by St. Louis store!`);
    } catch (err) {
      toast(`AI grocery add failed: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ AI Smart Add';
    }
  }

  function logMealEntryToSelectedDate({ name, protein, calories, fiber, cost, isAnchor = false }) {
    const prof = getActiveProfile();
    const day = ensureDayEntry(prof, ui.selectedDate, ui.selectedDate === getTodayStr());
    day.meals.push({
      id: uid('m'),
      name,
      protein: Number(protein) || 0,
      calories: Number(calories) || 0,
      fiber: Number(fiber) || 0,
      cost: Number(cost) || 0,
      servings: 1,
      isAnchor
    });
    saveState();
    renderDashboard();
    toast(`Logged "${name}" (+${Math.round(protein)}g P)`);
  }

  function openProfilesModal() {
    renderProfilesList();
    document.getElementById('modal-profiles').showModal();
  }

  function renderProfilesList() {
    const activeId = state.activeProfileId;
    document.getElementById('profiles-list').innerHTML = state.profiles
      .map((p) => {
        const isActive = p.id === activeId;
        const scans = p.inbodyScans || [];
        const latest = scans[scans.length - 1];
        return `<div class="profile-item ${isActive ? 'active' : ''}">
          <div>
            <strong>${escapeHtml(p.avatar || '👤')} ${escapeHtml(p.name)}</strong>
            ${isActive ? ' <span class="badge badge-success">Active</span>' : ''}
            <div class="muted-text">${escapeHtml(p.dietType)} · ${p.targets.protein}g P / ${p.targets.calories} kcal${latest ? ` · ${latest.bf}% BF` : ''}</div>
          </div>
          <div class="hero-actions">
            ${!isActive ? `<button class="btn btn-primary" data-switch-profile="${p.id}">Switch</button>` : ''}
            ${state.profiles.length > 1 ? `<button class="btn btn-ghost-danger" data-delete-profile="${p.id}">Delete</button>` : ''}
          </div>
        </div>`;
      })
      .join('');
  }

  function populateModelSelect(models, currentModel) {
    const sel = document.getElementById('set-ai-model');
    const unique = Array.from(new Set([...(models || window.LeanCutAI.DEFAULT_MODELS), currentModel].filter(Boolean)));
    sel.innerHTML = unique.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');
    sel.value = currentModel || unique[0];
  }

  function openSettingsModal(focusKey = false) {
    const prof = getActiveProfile();
    const hasProfileOverride = Boolean(prof.aiKeyOverride && prof.aiKeyOverride.trim());
    document.getElementById('set-key-scope').value = hasProfileOverride ? 'profile' : 'global';
    document.getElementById('set-api-key').value = hasProfileOverride ? prof.aiKeyOverride : state.aiConfig.globalApiKey || '';
    document.getElementById('set-api-key').type = 'password';
    document.getElementById('btn-toggle-key-vis').textContent = 'Show';
    populateModelSelect(state.aiConfig.availableModels, state.aiConfig.model);
    document.getElementById('set-ai-custom-model').value = '';
    document.getElementById('api-test-status').hidden = true;

    document.getElementById('set-prof-name').value = prof.name;
    document.getElementById('set-prof-avatar').value = prof.avatar || '🥚';
    document.getElementById('set-diet-type').value = prof.dietType || 'Eggetarian';
    document.getElementById('set-diet-rules').value = prof.dietRules || '';
    document.getElementById('set-protein').value = prof.targets.protein;
    document.getElementById('set-calories').value = prof.targets.calories;
    document.getElementById('set-fiber').value = prof.targets.fiber;
    document.getElementById('set-budget').value = prof.targets.dailyBudget || 10;
    document.getElementById('set-goal-bf').value = prof.targets.goalBf || 20;

    document.getElementById('set-anchor-enabled').checked = Boolean(prof.morningAnchor?.enabled);
    document.getElementById('set-anchor-name').value = prof.morningAnchor?.name || '';
    document.getElementById('set-anchor-protein').value = prof.morningAnchor?.protein ?? 25;
    document.getElementById('set-anchor-calories').value = prof.morningAnchor?.calories ?? 120;
    document.getElementById('set-anchor-fiber').value = prof.morningAnchor?.fiber ?? 0;
    document.getElementById('set-anchor-cost').value = prof.morningAnchor?.cost ?? 1.0;

    const modal = document.getElementById('modal-settings');
    modal.showModal();
    if (focusKey) setTimeout(() => document.getElementById('set-api-key').focus(), 60);
  }

  async function testAndFetchModels(apiKeyInputVal, statusEl) {
    const key = (apiKeyInputVal || '').trim();
    if (!key) {
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.className = 'status-msg err';
        statusEl.textContent = 'Please paste a Google AI Studio API key first.';
      }
      return false;
    }

    if (statusEl) {
      statusEl.hidden = false;
      statusEl.className = 'status-msg';
      statusEl.textContent = 'Testing key & fetching live Gemini models...';
    }

    try {
      const liveModels = await window.LeanCutAI.listAvailableModels(key);
      state.aiConfig.availableModels = liveModels;
      if (!liveModels.includes(state.aiConfig.model)) {
        state.aiConfig.model = liveModels[0];
      }
      populateModelSelect(liveModels, state.aiConfig.model);
      saveState();
      if (statusEl) {
        statusEl.className = 'status-msg ok';
        statusEl.textContent = `✓ Key verified! Loaded ${liveModels.length} live Gemini models (active: ${state.aiConfig.model}).`;
      }
      return true;
    } catch (err) {
      if (statusEl) {
        statusEl.className = 'status-msg err';
        statusEl.textContent = `✕ Verification failed: ${err.message}`;
      }
      return false;
    }
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Tabs
    document.querySelectorAll('.nav-btn, .mobile-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Header actions
    document.getElementById('btn-theme-toggle').addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyTheme();
    });
    document.getElementById('btn-open-profiles').addEventListener('click', openProfilesModal);
    document.getElementById('btn-open-settings').addEventListener('click', () => openSettingsModal(false));
    document.getElementById('btn-dismiss-banner')?.addEventListener('click', () => {
      const el = document.getElementById('fallback-banner');
      if (el) { el.hidden = true; el.style.display = 'none'; }
    });

    // Modal close buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => document.getElementById(btn.dataset.closeModal).close());
    });
    document.querySelectorAll('dialog.modal').forEach((dlg) => {
      dlg.addEventListener('click', (e) => {
        if (e.target === dlg) dlg.close();
      });
    });

    // Date switcher
    document.getElementById('btn-prev-day').addEventListener('click', () => {
      ui.selectedDate = window.LeanCutAI.shiftDateStr(ui.selectedDate, -1);
      renderDashboard();
    });
    document.getElementById('btn-next-day').addEventListener('click', () => {
      ui.selectedDate = window.LeanCutAI.shiftDateStr(ui.selectedDate, 1);
      renderDashboard();
    });
    document.getElementById('btn-jump-today').addEventListener('click', () => {
      ui.selectedDate = getTodayStr();
      renderDashboard();
    });
    document.getElementById('date-picker').addEventListener('change', (e) => {
      if (e.target.value) {
        ui.selectedDate = e.target.value;
        renderDashboard();
      }
    });
    document.getElementById('week-day-strip').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-select-date]');
      if (!btn) return;
      ui.selectedDate = btn.dataset.selectDate;
      renderDashboard();
    });

    // Dashboard actions
    document.getElementById('btn-open-log-modal').addEventListener('click', () => openLogModal('presets'));
    document.getElementById('btn-open-ai-log').addEventListener('click', () => openLogModal('ai'));
    document.getElementById('btn-quick-custom').addEventListener('click', () => openLogModal('manual'));
    document.getElementById('btn-goto-exercise').addEventListener('click', () => switchTab('exercise'));

    // Segmented Food & Deals sub-tabs
    document.querySelectorAll('[data-food-sub]').forEach((btn) => {
      btn.addEventListener('click', () => switchFoodSubTab(btn.dataset.foodSub));
    });

    // Install App Banner & Settings WebAPK Button
    const triggerWebApkInstall = async () => {
      if (ui.deferredInstallPrompt) {
        ui.deferredInstallPrompt.prompt();
        await ui.deferredInstallPrompt.userChoice;
        ui.deferredInstallPrompt = null;
        const banner = document.getElementById('install-app-banner');
        if (banner) { banner.hidden = true; banner.style.display = 'none'; }
      } else {
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
        toast(isStandalone ? 'Already installed as a phone app!' : 'In Chrome, tap ⋮ menu → "Install app" (or download the Android .apk below).');
      }
    };
    document.getElementById('btn-install-app')?.addEventListener('click', triggerWebApkInstall);
    document.getElementById('btn-settings-install-pwa')?.addEventListener('click', triggerWebApkInstall);
    document.getElementById('btn-dismiss-install')?.addEventListener('click', () => {
      const el = document.getElementById('install-app-banner');
      if (el) { el.hidden = true; el.style.display = 'none'; }
    });

    // Floating Voice Command FAB & Bottom Sheet
    document.getElementById('btn-fab-voice').addEventListener('click', () => {
      const dlg = document.getElementById('modal-voice-command');
      document.getElementById('sheet-voice-feedback').hidden = true;
      document.getElementById('sheet-voice-status').textContent = 'Listening... speak your meal, workout, steps, or grocery!';
      dlg.showModal();
      // Start listening automatically on 1 tap!
      setTimeout(() => document.getElementById('btn-sheet-mic').click(), 80);
    });
    attachVoiceButton('btn-sheet-mic', 'sheet-voice-input', {
      onFinal: (text) => {
        document.getElementById('sheet-voice-status').textContent = `Heard: "${text}"`;
        runSmartAutoLog({ utterance: text, feedbackElId: 'sheet-voice-feedback', inputElId: 'sheet-voice-input' });
      },
      onAudioFallback: (blob) => {
        document.getElementById('sheet-voice-status').textContent = 'Processing voice recording...';
        runSmartAutoLog({ audioBlob: blob, feedbackElId: 'sheet-voice-feedback', inputElId: 'sheet-voice-input' });
      }
    });
    document.getElementById('form-sheet-voice').addEventListener('submit', (e) => {
      e.preventDefault();
      runSmartAutoLog({
        utterance: document.getElementById('sheet-voice-input').value,
        feedbackElId: 'sheet-voice-feedback',
        inputElId: 'sheet-voice-input'
      });
    });
    document.querySelectorAll('[data-voice-example]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = btn.dataset.voiceExample;
        document.getElementById('sheet-voice-input').value = text;
        runSmartAutoLog({ utterance: text, feedbackElId: 'sheet-voice-feedback', inputElId: 'sheet-voice-input' });
      });
    });

    // Exercise Tab Controls
    document.querySelectorAll('[data-add-steps]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prof = getActiveProfile();
        const day = ensureDayEntry(prof, ui.selectedDate, ui.selectedDate === getTodayStr());
        day.steps = (Number(day.steps) || 0) + Number(btn.dataset.addSteps);
        saveState();
        renderExerciseTab();
        renderDashboard();
        toast(`Steps: ${day.steps.toLocaleString()}`);
      });
    });
    document.getElementById('btn-set-steps').addEventListener('click', () => {
      const val = Number(document.getElementById('input-steps-exact').value);
      if (isNaN(val) || val < 0) return;
      const prof = getActiveProfile();
      const day = ensureDayEntry(prof, ui.selectedDate, ui.selectedDate === getTodayStr());
      day.steps = Math.round(val);
      saveState();
      document.getElementById('input-steps-exact').value = '';
      renderExerciseTab();
      renderDashboard();
      toast(`Steps set to ${day.steps.toLocaleString()}`);
    });
    document.getElementById('exercise-presets-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset-ex]');
      if (!btn) return;
      const preset = EXERCISE_PRESETS[Number(btn.dataset.presetEx)];
      if (preset) logExerciseToSelectedDate(preset);
    });
    document.getElementById('logged-exercises-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-remove-exercise]');
      if (!btn) return;
      const prof = getActiveProfile();
      const day = ensureDayEntry(prof, ui.selectedDate, false);
      day.exercises = (day.exercises || []).filter((ex) => ex.id !== btn.dataset.removeExercise);
      saveState();
      renderExerciseTab();
      renderDashboard();
      toast('Removed exercise');
    });
    document.getElementById('form-manual-exercise').addEventListener('submit', (e) => {
      e.preventDefault();
      logExerciseToSelectedDate({
        name: document.getElementById('ex-manual-name').value.trim(),
        type: document.getElementById('ex-manual-type').value,
        sets: Number(document.getElementById('ex-manual-sets').value) || null,
        reps: Number(document.getElementById('ex-manual-reps').value) || null,
        weightLb: Number(document.getElementById('ex-manual-weight').value) || null,
        minutes: Number(document.getElementById('ex-manual-min').value) || 20,
        caloriesBurned: Number(document.getElementById('ex-manual-burn').value) || 120
      });
      e.target.reset();
    });
    document.getElementById('form-ai-exercise').addEventListener('submit', (e) => {
      e.preventDefault();
      runSmartAutoLog({
        utterance: document.getElementById('ai-exercise-input').value,
        feedbackElId: 'exercise-voice-feedback',
        inputElId: 'ai-exercise-input'
      });
    });
    attachVoiceButton('btn-voice-exercise', 'ai-exercise-input', {
      onFinal: (text) => runSmartAutoLog({ utterance: text, feedbackElId: 'exercise-voice-feedback', inputElId: 'ai-exercise-input' }),
      onAudioFallback: (blob) => runSmartAutoLog({ audioBlob: blob, feedbackElId: 'exercise-voice-feedback', inputElId: 'ai-exercise-input' })
    });
    document.querySelectorAll('[data-ai-workout]').forEach((btn) => {
      btn.addEventListener('click', () => runAiGenerateWorkout(btn.dataset.aiWorkout));
    });

    // Gym Rest Timer
    document.querySelectorAll('[data-timer-sec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (ui.timerInterval) { clearInterval(ui.timerInterval); ui.timerInterval = null; document.getElementById('btn-timer-toggle').textContent = 'Start'; }
        ui.timerTargetSec = Number(btn.dataset.timerSec);
        ui.timerRemainingSec = ui.timerTargetSec;
        document.querySelectorAll('[data-timer-sec]').forEach((b) => b.classList.toggle('active', b === btn));
        updateTimerDisplay();
      });
    });
    document.getElementById('btn-timer-toggle').addEventListener('click', (e) => {
      if (ui.timerInterval) {
        clearInterval(ui.timerInterval);
        ui.timerInterval = null;
        e.currentTarget.textContent = 'Start';
      } else {
        if (ui.timerRemainingSec <= 0) ui.timerRemainingSec = ui.timerTargetSec;
        e.currentTarget.textContent = 'Pause';
        ui.timerInterval = setInterval(() => {
          ui.timerRemainingSec--;
          updateTimerDisplay();
          if (ui.timerRemainingSec <= 0) {
            clearInterval(ui.timerInterval);
            ui.timerInterval = null;
            document.getElementById('btn-timer-toggle').textContent = 'Start';
            playTimerDoneCue();
            toast('⏱️ Rest complete — next set!');
          }
        }, 1000);
      }
    });
    document.getElementById('btn-timer-reset').addEventListener('click', () => {
      if (ui.timerInterval) { clearInterval(ui.timerInterval); ui.timerInterval = null; }
      ui.timerRemainingSec = ui.timerTargetSec;
      document.getElementById('btn-timer-toggle').textContent = 'Start';
      updateTimerDisplay();
    });

    document.getElementById('btn-reset-day').addEventListener('click', () => {
      const prof = getActiveProfile();
      const meals = [];
      if (prof.morningAnchor?.enabled) {
        meals.push({
          id: uid('anchor'),
          name: prof.morningAnchor.name,
          protein: Number(prof.morningAnchor.protein) || 0,
          calories: Number(prof.morningAnchor.calories) || 0,
          fiber: Number(prof.morningAnchor.fiber) || 0,
          cost: Number(prof.morningAnchor.cost) || 0,
          servings: 1,
          isAnchor: true
        });
      }
      const existingCheckIn = prof.logsByDate[ui.selectedDate]?.checkIn || null;
      prof.logsByDate[ui.selectedDate] = { meals, checkIn: existingCheckIn };
      saveState();
      renderDashboard();
      toast(prof.morningAnchor?.enabled ? 'Day reset to Morning Anchor!' : 'Day log cleared!');
    });

    // Quick-add bar & Logged meal controls (event delegation)
    document.getElementById('quick-add-bar').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-quick-log-meal]');
      if (!btn) return;
      const meal = mealsData.find((m) => m.id === btn.dataset.quickLogMeal);
      if (meal) {
        logMealEntryToSelectedDate({
          name: meal.name,
          protein: meal.protein,
          calories: meal.calories,
          fiber: meal.fiber,
          cost: meal.estCost
        });
      }
    });

    document.getElementById('logged-meals-list').addEventListener('click', (e) => {
      const stepBtn = e.target.closest('[data-meal-step]');
      const rmBtn = e.target.closest('[data-remove-entry]');
      const prof = getActiveProfile();
      const day = ensureDayEntry(prof, ui.selectedDate, false);

      if (stepBtn) {
        const entry = day.meals.find((m) => m.id === stepBtn.dataset.entryId);
        if (!entry) return;
        const next = Math.max(0.5, Math.round(((entry.servings ?? 1) + Number(stepBtn.dataset.mealStep)) * 10) / 10);
        entry.servings = next;
        saveState();
        renderDashboard();
      } else if (rmBtn) {
        day.meals = day.meals.filter((m) => m.id !== rmBtn.dataset.removeEntry);
        saveState();
        renderDashboard();
        toast('Removed entry');
      }
    });

    // Check-In & Symptoms interactions
    document.querySelector('.checkin-ratings').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-set-rating]');
      if (!btn) return;
      updateCurrentCheckIn((ci) => {
        ci[btn.dataset.setRating] = Number(btn.dataset.val);
      });
    });

    document.getElementById('workout-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-set-workout]');
      if (!btn) return;
      updateCurrentCheckIn((ci) => {
        ci.workout = ci.workout === btn.dataset.setWorkout ? '' : btn.dataset.setWorkout;
      });
    });

    document.getElementById('symptom-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-toggle-symptom]');
      if (!btn) return;
      const sym = btn.dataset.toggleSymptom;
      updateCurrentCheckIn((ci) => {
        const set = new Set(ci.symptoms || []);
        if (set.has(sym)) set.delete(sym);
        else set.add(sym);
        ci.symptoms = Array.from(set);
      });
    });

    document.getElementById('btn-save-checkin').addEventListener('click', () => {
      const note = document.getElementById('checkin-notes').value.trim();
      updateCurrentCheckIn((ci) => {
        ci.notes = note;
      }, 'Daily check-in & symptoms saved!');
    });

    document.getElementById('btn-goto-ai-symptoms').addEventListener('click', () => {
      switchTab('coach');
    });

    // InBody modal & delete
    document.getElementById('btn-open-inbody-modal').addEventListener('click', () => {
      document.getElementById('inbody-date').value = ui.selectedDate;
      document.getElementById('modal-inbody').showModal();
    });

    document.getElementById('form-inbody').addEventListener('submit', (e) => {
      e.preventDefault();
      const prof = getActiveProfile();
      const date = document.getElementById('inbody-date').value;
      const weight = Number(document.getElementById('inbody-weight').value);
      const smm = Number(document.getElementById('inbody-smm').value);
      const bf = Number(document.getElementById('inbody-bf').value);
      if (!date || !weight || !smm || !bf) return;

      prof.inbodyScans.push({ id: uid('scan'), date, weight, smm, bf });
      saveState();
      document.getElementById('modal-inbody').close();
      e.target.reset();
      renderDashboard();
      toast(`Saved InBody scan (${bf.toFixed(1)}% BF)`);
    });

    document.getElementById('inbody-history-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-delete-scan]');
      if (!btn) return;
      const prof = getActiveProfile();
      if (prof.inbodyScans.length <= 1) return;
      prof.inbodyScans = prof.inbodyScans.filter((s) => s.id !== btn.dataset.deleteScan);
      saveState();
      renderDashboard();
      toast('Deleted scan');
    });

    // Log Modal tabs & forms
    document.querySelectorAll('.modal-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchLogSubTab(btn.dataset.logTab));
    });
    document.getElementById('modal-meal-search').addEventListener('input', (e) => {
      renderModalMealPresets(e.target.value);
    });
    document.getElementById('modal-meal-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-modal-log-meal]');
      if (!btn) return;
      const meal = getAllMeals().find((m) => m.id === btn.dataset.modalLogMeal);
      if (!meal) return;
      logMealEntryToSelectedDate({
        name: meal.name,
        protein: meal.protein,
        calories: meal.calories,
        fiber: meal.fiber,
        cost: meal.estCost
      });
      document.getElementById('modal-log-meal').close();
    });

    document.getElementById('form-manual-log').addEventListener('submit', (e) => {
      e.preventDefault();
      logMealEntryToSelectedDate({
        name: document.getElementById('manual-name').value.trim(),
        protein: Number(document.getElementById('manual-protein').value),
        calories: Number(document.getElementById('manual-calories').value),
        fiber: Number(document.getElementById('manual-fiber').value),
        cost: Number(document.getElementById('manual-cost').value)
      });
      e.target.reset();
      document.getElementById('modal-log-meal').close();
    });

    // AI Natural-Language Food Parser
    document.getElementById('btn-ai-parse-meal').addEventListener('click', async () => {
      const desc = document.getElementById('ai-meal-desc').value.trim();
      const box = document.getElementById('ai-parse-result');
      if (!desc) return toast('Describe what you ate first.');
      const apiKey = getEffectiveApiKey();
      if (!apiKey) {
        box.hidden = false;
        box.innerHTML = `<p class="muted-text">Add your free Google AI Studio key in <strong>Settings</strong> first to use AI meal parsing.</p>`;
        return;
      }

      box.hidden = false;
      box.innerHTML = `<p>✨ Estimating macros with Gemini...</p>`;
      try {
        const { meal, resolvedModel } = await window.LeanCutAI.parseNaturalLanguageMeal({
          apiKey,
          model: state.aiConfig.model,
          description: desc,
          profile: getActiveProfile()
        });
        if (resolvedModel && resolvedModel !== state.aiConfig.model) {
          state.aiConfig.model = resolvedModel;
          saveState();
        }
        box.innerHTML = `
          <strong>${escapeHtml(meal.name)}</strong>
          <div>${meal.protein}g Protein · ${meal.calories} kcal · ${meal.fiber}g Fiber · ~$${meal.cost.toFixed(2)}</div>
          ${meal.notes ? `<div class="muted-text">${escapeHtml(meal.notes)}</div>` : ''}
          ${meal.dietWarning ? `<div class="status-msg err">⚠️ Diet rule note: ${escapeHtml(meal.dietWarning)}</div>` : ''}
          <button type="button" id="btn-confirm-ai-meal" class="btn btn-primary full-width">+ Confirm &amp; Log Meal</button>
        `;
        document.getElementById('btn-confirm-ai-meal').addEventListener('click', () => {
          logMealEntryToSelectedDate(meal);
          document.getElementById('ai-meal-desc').value = '';
          box.hidden = true;
          document.getElementById('modal-log-meal').close();
        });
      } catch (err) {
        box.innerHTML = `<div class="status-msg err">${escapeHtml(err.message)}</div>`;
      }
    });

    // Leaderboard controls
    document.getElementById('food-search').addEventListener('input', (e) => {
      ui.foodSearch = e.target.value;
      renderLeaderboard();
    });
    document.getElementById('food-sort').addEventListener('change', (e) => {
      ui.foodSort = e.target.value;
      renderLeaderboard();
    });
    document.getElementById('food-store-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-food-store]');
      if (!btn) return;
      ui.foodStore = btn.dataset.foodStore;
      renderLeaderboard();
    });
    document.getElementById('food-category-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-food-cat]');
      if (!btn) return;
      ui.foodCategory = btn.dataset.foodCat;
      renderLeaderboard();
    });
    document.querySelectorAll('[data-prep]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.foodPrep = btn.dataset.prep;
        document.querySelectorAll('[data-prep]').forEach((b) => b.classList.toggle('active', b === btn));
        renderLeaderboard();
      });
    });
    document.getElementById('btn-deals-only').addEventListener('click', (e) => {
      ui.dealsOnly = !ui.dealsOnly;
      e.currentTarget.classList.toggle('active', ui.dealsOnly);
      renderLeaderboard();
    });
    document.getElementById('btn-view-cards').addEventListener('click', () => {
      ui.leaderboardView = 'cards';
      document.getElementById('btn-view-cards').classList.add('active');
      document.getElementById('btn-view-table').classList.remove('active');
      renderLeaderboard();
    });
    document.getElementById('btn-view-table').addEventListener('click', () => {
      ui.leaderboardView = 'table';
      document.getElementById('btn-view-table').classList.add('active');
      document.getElementById('btn-view-cards').classList.remove('active');
      renderLeaderboard();
    });

    document.getElementById('leaderboard-container').addEventListener('click', (e) => {
      const logBtn = e.target.closest('[data-log-food]');
      const grocBtn = e.target.closest('[data-grocery-food]');
      const allFoods = getAllFoods();
      if (logBtn) {
        const f = allFoods.find((x) => x.id === logBtn.dataset.logFood);
        if (!f) return;
        logMealEntryToSelectedDate({
          name: `${f.name} (${f.servingDesc})`,
          protein: f.proteinPerServing,
          calories: f.caloriesPerServing,
          fiber: f.fiberPerServing,
          cost: f.costPerServing
        });
      } else if (grocBtn) {
        const f = allFoods.find((x) => x.id === grocBtn.dataset.groceryFood);
        if (!f) return;
        addGroceryItem({ name: f.name, store: f.store, qty: f.packageSize, estPrice: f.packagePrice });
        toast(`Added to ${STORES[f.store]?.short || f.store} grocery list!`);
      }
    });

    // Leaderboard AI Auto-Add
    document.getElementById('form-ai-add-food').addEventListener('submit', (e) => {
      e.preventDefault();
      runAiAddFood(document.getElementById('ai-food-input').value);
    });
    attachVoiceButton('btn-voice-food', 'ai-food-input', {
      onFinal: (text) => runAiAddFood(text)
    });

    // Quick Meals controls
    document.getElementById('form-ai-add-meal').addEventListener('submit', (e) => {
      e.preventDefault();
      runAiBuildMeal(document.getElementById('ai-meal-build-input').value);
    });
    attachVoiceButton('btn-voice-meal', 'ai-meal-build-input', {
      onFinal: (text) => runAiBuildMeal(text)
    });

    document.getElementById('meal-search').addEventListener('input', (e) => {
      ui.mealSearch = e.target.value;
      renderMealsTab();
    });
    document.getElementById('meal-prep-filter').addEventListener('change', (e) => {
      ui.mealPrepMax = Number(e.target.value);
      renderMealsTab();
    });
    document.getElementById('meal-store-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-meal-store]');
      if (!btn) return;
      ui.mealStore = btn.dataset.mealStore;
      renderMealsTab();
    });
    document.getElementById('meal-category-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-meal-cat]');
      if (!btn) return;
      ui.mealCategory = btn.dataset.mealCat;
      renderMealsTab();
    });

    document.getElementById('meals-container').addEventListener('click', (e) => {
      const logBtn = e.target.closest('[data-log-meal]');
      const grocBtn = e.target.closest('[data-grocery-meal]');
      const allMeals = getAllMeals();
      if (logBtn) {
        const m = allMeals.find((x) => x.id === logBtn.dataset.logMeal);
        if (!m) return;
        logMealEntryToSelectedDate({
          name: m.name,
          protein: m.protein,
          calories: m.calories,
          fiber: m.fiber,
          cost: m.estCost
        });
      } else if (grocBtn) {
        const m = allMeals.find((x) => x.id === grocBtn.dataset.groceryMeal);
        if (!m) return;
        (m.ingredients || []).forEach((ing) => addGroceryItem(ing));
        toast(`Added ${(m.ingredients || []).length} ingredients to Grocery List!`);
      }
    });

    // Grocery controls
    document.getElementById('form-ai-grocery').addEventListener('submit', (e) => {
      e.preventDefault();
      runAiAddGroceries(document.getElementById('ai-grocery-input').value);
    });
    attachVoiceButton('btn-voice-grocery', 'ai-grocery-input', {
      onFinal: (text) => runAiAddGroceries(text)
    });
    document.getElementById('grocery-store-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-grocery-filter]');
      if (!btn) return;
      ui.groceryStoreFilter = btn.dataset.groceryFilter;
      renderGroceryTab();
    });

    document.getElementById('form-add-grocery').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('grocery-item-name').value.trim();
      const store = document.getElementById('grocery-item-store').value;
      const qty = document.getElementById('grocery-item-qty').value.trim() || '1';
      const estPrice = Number(document.getElementById('grocery-item-price').value) || 0;
      if (!name) return;
      addGroceryItem({ name, store, qty, estPrice });
      e.target.reset();
      renderGroceryTab();
      toast(`Added "${name}" to ${STORES[store]?.short || store}`);
    });

    document.getElementById('grocery-groups').addEventListener('change', (e) => {
      const cb = e.target.closest('[data-toggle-grocery]');
      if (!cb) return;
      const prof = getActiveProfile();
      const item = prof.groceryList.find((i) => i.id === cb.dataset.toggleGrocery);
      if (item) {
        item.checked = cb.checked;
        saveState();
        renderHeader();
        renderGroceryTab();
      }
    });

    document.getElementById('grocery-groups').addEventListener('click', (e) => {
      const del = e.target.closest('[data-delete-grocery]');
      if (!del) return;
      const prof = getActiveProfile();
      prof.groceryList = prof.groceryList.filter((i) => i.id !== del.dataset.deleteGrocery);
      saveState();
      renderHeader();
      renderGroceryTab();
    });

    document.getElementById('btn-clear-checked').addEventListener('click', () => {
      const prof = getActiveProfile();
      const before = prof.groceryList.length;
      prof.groceryList = prof.groceryList.filter((i) => !i.checked);
      saveState();
      renderHeader();
      renderGroceryTab();
      toast(`Cleared ${before - prof.groceryList.length} checked item(s)`);
    });

    document.getElementById('btn-clear-all-grocery').addEventListener('click', () => {
      const prof = getActiveProfile();
      if (!prof.groceryList.length) return;
      if (!window.confirm('Clear all items from your grocery list?')) return;
      prof.groceryList = [];
      saveState();
      renderHeader();
      renderGroceryTab();
      toast('Grocery list cleared');
    });

    // Dashboard Voice & Smart Auto-Log
    document.getElementById('form-smart-voice').addEventListener('submit', (e) => {
      e.preventDefault();
      runSmartAutoLog({ utterance: document.getElementById('smart-voice-input').value });
    });
    attachVoiceButton('btn-voice-dashboard', 'smart-voice-input', {
      onFinal: (text) => runSmartAutoLog({ utterance: text }),
      onAudioFallback: (blob) => runSmartAutoLog({ audioBlob: blob })
    });
    attachVoiceButton('btn-voice-modal-meal', 'ai-meal-desc', {
      onFinal: () => document.getElementById('btn-ai-parse-meal').click()
    });

    // AI Coach Tab controls
    document.getElementById('btn-ai-configure').addEventListener('click', () => openSettingsModal(true));
    document.getElementById('btn-toggle-demo-week').addEventListener('click', toggleDemoWeek);
    document.getElementById('btn-toggle-tts').addEventListener('click', (e) => {
      ui.ttsEnabled = !ui.ttsEnabled;
      if (!ui.ttsEnabled) window.LeanCutAI.stopSpeaking();
      e.currentTarget.textContent = ui.ttsEnabled ? '🔊 Voice On' : '🔇 Voice Off';
      toast(ui.ttsEnabled ? 'Coach replies will be read aloud' : 'Voice read-aloud muted');
    });
    attachVoiceButton('btn-voice-coach', 'ai-chat-input', {
      onFinal: (text) => {
        document.getElementById('ai-chat-input').value = '';
        runAiChatTurn(text);
      }
    });

    document.getElementById('btn-quick-save-key').addEventListener('click', async () => {
      const val = document.getElementById('quick-api-key-input').value.trim();
      if (!val) return toast('Paste your Google AI Studio API key first.');
      state.aiConfig.globalApiKey = val;
      saveState();
      renderHeader();
      toast('Testing Google AI Studio key...');
      const ok = await testAndFetchModels(val, null);
      document.getElementById('quick-api-key-input').value = '';
      renderCoachTab();
      toast(ok ? `Key saved & verified (${state.aiConfig.model})!` : 'Key saved, but verification failed — check Settings.');
    });

    document.querySelectorAll('[data-ai-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prompt = AI_PROMPTS[btn.dataset.aiAction];
        if (prompt) runAiChatTurn(prompt);
      });
    });

    document.getElementById('form-ai-chat').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('ai-chat-input');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      runAiChatTurn(text);
    });

    document.getElementById('btn-clear-chat').addEventListener('click', () => {
      const prof = getActiveProfile();
      prof.aiChatHistory = [];
      saveState();
      renderCoachTab();
      toast('Conversation cleared');
    });

    // Profiles modal
    document.getElementById('profiles-list').addEventListener('click', (e) => {
      const sw = e.target.closest('[data-switch-profile]');
      const del = e.target.closest('[data-delete-profile]');
      if (sw) {
        state.activeProfileId = sw.dataset.switchProfile;
        saveState();
        document.getElementById('modal-profiles').close();
        renderAll();
        toast(`Switched to ${getActiveProfile().name}`);
      } else if (del) {
        if (state.profiles.length <= 1) return;
        const target = state.profiles.find((p) => p.id === del.dataset.deleteProfile);
        if (!window.confirm(`Delete profile "${target?.name}" and its local history?`)) return;
        state.profiles = state.profiles.filter((p) => p.id !== del.dataset.deleteProfile);
        if (state.activeProfileId === del.dataset.deleteProfile) {
          state.activeProfileId = state.profiles[0].id;
        }
        saveState();
        renderProfilesList();
        renderAll();
        toast('Profile deleted');
      }
    });

    document.getElementById('form-new-profile').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('new-prof-name').value.trim();
      if (!name) return;
      const weight = Number(document.getElementById('new-prof-weight').value) || 160;
      const bf = Number(document.getElementById('new-prof-bf').value) || 22;
      const estSmm = Math.round(weight * (1 - bf / 100) * 0.56 * 10) / 10;
      const today = getTodayStr();
      const newProf = {
        id: uid('prof'),
        name,
        avatar: document.getElementById('new-prof-avatar').value.trim() || '💪',
        dietType: document.getElementById('new-prof-diet').value,
        dietRules: document.getElementById('new-prof-restrictions').value.trim(),
        targets: {
          protein: Number(document.getElementById('new-prof-protein').value) || 130,
          calories: Number(document.getElementById('new-prof-calories').value) || 2000,
          fiber: Number(document.getElementById('new-prof-fiber').value) || 30,
          dailyBudget: 12.0,
          goalBf: Number(document.getElementById('new-prof-goal-bf').value) || 18
        },
        morningAnchor: { enabled: false, name: 'Morning Protein Shake', protein: 25, calories: 120, fiber: 0, cost: 1.0 },
        aiKeyOverride: '',
        inbodyScans: [{ id: uid('scan'), date: today, weight, smm: estSmm, bf }],
        logsByDate: {},
        groceryList: [],
        aiChatHistory: []
      };
      state.profiles.push(newProf);
      state.activeProfileId = newProf.id;
      saveState();
      e.target.reset();
      document.getElementById('modal-profiles').close();
      renderAll();
      toast(`Created & switched to "${newProf.name}"!`);
    });

    // Settings Modal
    document.getElementById('btn-toggle-key-vis').addEventListener('click', (e) => {
      const inp = document.getElementById('set-api-key');
      const showing = inp.type === 'text';
      inp.type = showing ? 'password' : 'text';
      e.currentTarget.textContent = showing ? 'Show' : 'Hide';
    });

    document.getElementById('set-key-scope').addEventListener('change', (e) => {
      const prof = getActiveProfile();
      document.getElementById('set-api-key').value =
        e.target.value === 'profile' ? prof.aiKeyOverride || '' : state.aiConfig.globalApiKey || '';
    });

    document.getElementById('btn-test-api-key').addEventListener('click', () => {
      testAndFetchModels(
        document.getElementById('set-api-key').value,
        document.getElementById('api-test-status')
      );
    });

    document.getElementById('btn-clear-api-key').addEventListener('click', () => {
      const scope = document.getElementById('set-key-scope').value;
      const prof = getActiveProfile();
      if (scope === 'profile') prof.aiKeyOverride = '';
      else state.aiConfig.globalApiKey = '';
      document.getElementById('set-api-key').value = '';
      saveState();
      renderHeader();
      renderCoachTab();
      toast('API key cleared from this device');
    });

    document.getElementById('form-settings').addEventListener('submit', (e) => {
      e.preventDefault();
      const prof = getActiveProfile();
      const scope = document.getElementById('set-key-scope').value;
      const keyVal = document.getElementById('set-api-key').value.trim();

      if (scope === 'profile') {
        prof.aiKeyOverride = keyVal;
      } else {
        state.aiConfig.globalApiKey = keyVal;
        prof.aiKeyOverride = '';
      }

      const customModel = document.getElementById('set-ai-custom-model').value.trim();
      state.aiConfig.model = customModel || document.getElementById('set-ai-model').value || 'gemini-flash-latest';

      prof.name = document.getElementById('set-prof-name').value.trim() || prof.name;
      prof.avatar = document.getElementById('set-prof-avatar').value.trim() || '🥚';
      prof.dietType = document.getElementById('set-diet-type').value.trim() || 'Eggetarian';
      prof.dietRules = document.getElementById('set-diet-rules').value.trim();
      prof.targets.protein = Number(document.getElementById('set-protein').value) || 125;
      prof.targets.calories = Number(document.getElementById('set-calories').value) || 1850;
      prof.targets.fiber = Number(document.getElementById('set-fiber').value) || 35;
      prof.targets.dailyBudget = Number(document.getElementById('set-budget').value) || 10;
      prof.targets.goalBf = Number(document.getElementById('set-goal-bf').value) || 20;

      prof.morningAnchor = {
        enabled: document.getElementById('set-anchor-enabled').checked,
        name: document.getElementById('set-anchor-name').value.trim() || 'Morning Anchor Shake',
        protein: Number(document.getElementById('set-anchor-protein').value) || 0,
        calories: Number(document.getElementById('set-anchor-calories').value) || 0,
        fiber: Number(document.getElementById('set-anchor-fiber').value) || 0,
        cost: Number(document.getElementById('set-anchor-cost').value) || 0
      };

      saveState();
      document.getElementById('modal-settings').close();
      renderAll();
      toast('Settings saved!');
    });

    // Export / Import / Factory Reset
    document.getElementById('btn-export-json').addEventListener('click', () => {
      // Strip API keys before exporting by default for safety, keep profiles & logs
      const safeClone = JSON.parse(JSON.stringify(state));
      safeClone.aiConfig.globalApiKey = '';
      safeClone.profiles.forEach((p) => { p.aiKeyOverride = ''; });
      const blob = new Blob([JSON.stringify(safeClone, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `leancut-stl-backup-${getTodayStr()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Backup exported (API keys excluded for safety)');
    });

    document.getElementById('input-import-json').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(reader.result);
          if (!imported.profiles || !Array.isArray(imported.profiles)) throw new Error('Invalid backup format');
          const existingKey = state.aiConfig.globalApiKey;
          state = imported;
          if (!state.aiConfig) state.aiConfig = { globalApiKey: existingKey, model: 'gemini-flash-latest', availableModels: [...window.LeanCutAI.DEFAULT_MODELS] };
          if (!state.aiConfig.globalApiKey && existingKey) state.aiConfig.globalApiKey = existingKey;
          saveState();
          renderAll();
          document.getElementById('modal-settings').close();
          toast('Backup imported successfully!');
        } catch (err) {
          toast(`Import failed: ${err.message}`);
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('btn-factory-reset').addEventListener('click', () => {
      if (!window.confirm('Reset ALL profiles, logs, InBody scans, and settings back to factory defaults?')) return;
      localStorage.removeItem(STORAGE_KEY);
      state = createDefaultState();
      saveState();
      document.getElementById('modal-settings').close();
      renderAll();
      toast('App reset to factory defaults');
    });
  }

  function renderAll() {
    applyTheme();
    renderHeader();
    renderDashboard();
    renderExerciseTab();
    renderLeaderboard();
    renderMealsTab();
    renderGroceryTab();
    renderCoachTab();
    updateTimerDisplay();
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloaded) return;
        reloaded = true;
        window.location.reload();
      });
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        reg.update().catch(() => {});
      }).catch(() => {});
    }
  }

  // ==================== BOOT ====================
  async function init() {
    state = loadState();
    applyTheme();
    await loadDatasets();
    bindEvents();
    renderAll();
    registerServiceWorker();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
