
import { Recipe, Ingredient } from '../types';

const STORAGE_KEY = 'recipeManagerData';

interface StorageData {
    recipes: Recipe[];
    ingredients: Ingredient[];
    categories: string[];
    stores: string[];
}

export const INITIAL_CATEGORIES = [
    "ALFAJORES", "ALL DAY BREAKFAST", "BAKERY", "COFFEE", "COLD DRINKS",
    "DESSERTS", "EMPANADAS", "HEALTHY", "MILKSHAKES & FRAPPÉS", 
    "SANDWICHES", "SMOOTHIES & REFRESHERS", "SPECIAL LATTES", 
    "TEA & MORE", "CROISSANTS"
];

export const INITIAL_STORES = [
    "Main Kitchen"
];

export const getStoredData = (): StorageData | null => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        
        // Data structure sanity checks
        if (!data.categories) data.categories = INITIAL_CATEGORIES;
        if (!data.stores) data.stores = INITIAL_STORES;
        if (!data.recipes) data.recipes = [];
        if (!data.ingredients) data.ingredients = [];
        
        return data;
    } catch (e) {
        console.error("Failed to parse local storage data", e);
        return null;
    }
};

export const saveStoredData = (data: StorageData) => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
        console.error("Failed to save to local storage", e);
    }
};

export const INITIAL_INGREDIENTS: Ingredient[] = [
    { id: 1, name: 'All-purpose Flour', unit: 'cups', unitCost: 1.5, isUserCreated: false },
    { id: 2, name: 'Cornstarch', unit: 'tbsp', unitCost: 0.75, isUserCreated: false },
    { id: 3, name: 'Butter', unit: 'cups', unitCost: 3.0, isUserCreated: false },
    { id: 4, name: 'Dulce de Leche', unit: 'cups', unitCost: 5.0, isUserCreated: false },
    { id: 5, name: 'Sourdough Bread', unit: 'slices', unitCost: 1.5, isUserCreated: false },
    { id: 6, name: 'Ripe Avocado', unit: 'large', unitCost: 2.0, isUserCreated: false },
    { id: 7, name: 'Espresso Shot', unit: 'shots', unitCost: 1.5, isUserCreated: false },
    { id: 8, name: 'Whole Milk', unit: 'cups', unitCost: 0.75, isUserCreated: false },
    { id: 9, name: 'Vanilla Syrup', unit: 'pumps', unitCost: 0.5, isUserCreated: false }
];

export const INITIAL_RECIPES: Recipe[] = [
    {
        id: 1,
        name: 'Traditional Dulce de Leche Alfajores',
        code: 'ALF001',
        category: 'ALFAJORES',
        store: 'Main Kitchen',
        dateCreated: '2024-10-01',
        isUserCreated: false,
        image: null,
        ingredients: [
            { ingredientId: 1, name: 'All-purpose Flour', unit: 'cups', quantity: 2, unitCost: 1.5 },
            { ingredientId: 2, name: 'Cornstarch', unit: 'tbsp', quantity: 4, unitCost: 0.75 },
            { ingredientId: 3, name: 'Butter', unit: 'cups', quantity: 0.5, unitCost: 3.0 },
            { ingredientId: 4, name: 'Dulce de Leche', unit: 'cups', quantity: 1, unitCost: 5.0 }
        ],
        preparation: [
            'Mix flour and cornstarch in a bowl',
            'Cream butter with powdered sugar until light and fluffy',
            'Gradually add flour mixture to form a soft dough',
            'Roll dough thin and cut into circles',
            'Bake at 350°F for 10-12 minutes until lightly golden'
        ]
    }
];
