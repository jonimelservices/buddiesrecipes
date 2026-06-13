
export interface Ingredient {
    id: number;
    name: string;
    unit: string;
    unitCost: number;
    isUserCreated: boolean;
}

export interface RecipeIngredient {
    ingredientId: number | null;
    name: string;
    unit: string;
    quantity: number;
    unitCost: number;
}

export interface Recipe {
    id: number;
    name: string;
    code: string;
    category: string;
    store?: string;
    dateCreated: string;
    isUserCreated: boolean;
    image: string | null;
    ingredients: RecipeIngredient[];
    preparation: string[];
}

export interface User {
    id: string;
    email: string;
    role: 'admin' | 'chef';
    name?: string;
    picture?: string;
}

export const UNITS = [
    "cups", "tbsp", "tsp", "oz", "lbs", "grams", "liters", "ml", 
    "pieces", "cloves", "heads", "cans", "bottles", "large", 
    "medium", "small", "fillets", "leaves", "shots", "pumps", 
    "slices", "dollop"
];

export type Language = 'en' | 'es';