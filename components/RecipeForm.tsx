
import React, { useState, useEffect } from 'react';
import { Recipe, Ingredient, RecipeIngredient, Language } from '../types';
import { Plus, Trash2, Save, Upload, AlertCircle, Wand2 } from 'lucide-react';
import { t } from '../services/i18n';

interface RecipeFormProps {
    initialRecipe: Recipe | null;
    ingredients: Ingredient[];
    existingRecipes: Recipe[];
    categories: string[];
    stores?: string[];
    onSave: (recipe: Recipe) => void;
    onCancel: () => void;
    language: Language;
}

export default function RecipeForm({ initialRecipe, ingredients, existingRecipes, categories, stores = [], onSave, onCancel, language }: RecipeFormProps) {
    const [name, setName] = useState(initialRecipe?.name || '');
    const [code, setCode] = useState(initialRecipe?.code || '');
    const [category, setCategory] = useState(initialRecipe?.category || '');
    const [store, setStore] = useState(initialRecipe?.store || '');
    const [recipeIngredients, setRecipeIngredients] = useState<RecipeIngredient[]>(initialRecipe?.ingredients || []);
    const [preparation, setPreparation] = useState<string[]>(initialRecipe?.preparation || ['']);
    const [image, setImage] = useState<string | null>(initialRecipe?.image || null);
    const [error, setError] = useState('');

    const generateCode = () => {
        if (!category) {
            setError('Select a category first');
            return;
        }
        const prefix = category.substring(0, 3).toUpperCase();
        const existingCodes = existingRecipes
            .filter(r => r.code.startsWith(prefix))
            .map(r => {
                const numPart = r.code.replace(prefix, '');
                return parseInt(numPart, 10);
            })
            .filter(n => !isNaN(n));
        
        const nextNum = existingCodes.length > 0 ? Math.max(...existingCodes) + 1 : 1;
        setCode(`${prefix}${nextNum.toString().padStart(3, '0')}`);
        setError('');
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                setError("Image size should be less than 5MB");
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setImage(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const addIngredient = () => {
        setRecipeIngredients([...recipeIngredients, { ingredientId: null, name: '', unit: '', quantity: 0, unitCost: 0 }]);
    };

    const updateIngredient = (index: number, field: keyof RecipeIngredient, value: any) => {
        const updated = [...recipeIngredients];
        // @ts-ignore
        updated[index] = { ...updated[index], [field]: value };
        
        if (field === 'ingredientId') {
            const masterIng = ingredients.find(i => i.id === parseInt(value));
            if (masterIng) {
                updated[index].name = masterIng.name;
                updated[index].unit = masterIng.unit;
                updated[index].unitCost = masterIng.unitCost;
                updated[index].ingredientId = masterIng.id;
            } else {
                updated[index].name = '';
                updated[index].unit = '';
                updated[index].unitCost = 0;
                updated[index].ingredientId = null;
            }
        }

        setRecipeIngredients(updated);
    };

    const removeIngredient = (index: number) => {
        setRecipeIngredients(recipeIngredients.filter((_, i) => i !== index));
    };

    const addStep = () => {
        setPreparation([...preparation, '']);
    };

    const updateStep = (index: number, value: string) => {
        const updated = [...preparation];
        updated[index] = value;
        setPreparation(updated);
    };

    const removeStep = (index: number) => {
        setPreparation(preparation.filter((_, i) => i !== index));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!name || !code || !category) {
            setError('Please fill in all required fields');
            return;
        }
        if (recipeIngredients.length === 0) {
            setError('Add at least one ingredient');
            return;
        }

        if (!initialRecipe || initialRecipe.code !== code) {
            if (existingRecipes.some(r => r.code === code)) {
                setError('Recipe code already exists');
                return;
            }
        }

        const newRecipe: Recipe = {
            id: initialRecipe?.id || 0,
            name,
            code,
            category,
            store: store || undefined,
            dateCreated: initialRecipe?.dateCreated || new Date().toISOString(),
            isUserCreated: true,
            image,
            ingredients: recipeIngredients,
            preparation: preparation.filter(p => p.trim() !== '')
        };

        onSave(newRecipe);
    };

    const totalCost = recipeIngredients.reduce((sum, i) => sum + (i.quantity * i.unitCost), 0);
    const usedIngredientIds = new Set(recipeIngredients.map(i => i.ingredientId).filter(id => id !== null));

    return (
        <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-300">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-slate-900">
                    {initialRecipe ? t('editRecipe', language) : t('addNewRecipe', language)}
                </h2>
                <div className="flex gap-3">
                    <button onClick={onCancel} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition-colors">
                        {t('cancel', language)}
                    </button>
                    <button onClick={handleSubmit} className="bg-teal-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-teal-700 transition-colors flex items-center gap-2">
                        <Save size={20} /> {t('saveRecipe', language)}
                    </button>
                </div>
            </div>

            {error && (
                <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-center gap-3 border border-red-100">
                    <AlertCircle size={20} />
                    {error}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-6">
                    {/* Basic Info Card */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <h3 className="text-lg font-semibold text-slate-900 mb-4">{t('basicInfo', language)}</h3>
                        <div className="grid gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">{t('recipeName', language)}</label>
                                <input 
                                    type="text" 
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                    placeholder="e.g. Vanilla Latte"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">{t('category', language)}</label>
                                    <select 
                                        value={category}
                                        onChange={(e) => setCategory(e.target.value)}
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none bg-white"
                                    >
                                        <option value="">{t('selectCategory', language)}</option>
                                        {categories.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">{t('store', language)}</label>
                                    <select 
                                        value={store}
                                        onChange={(e) => setStore(e.target.value)}
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none bg-white"
                                    >
                                        <option value="">{t('selectStore', language)}</option>
                                        {stores.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-sm font-medium text-slate-700 mb-1">{t('code', language)}</label>
                                    <div className="flex gap-2">
                                        <input 
                                            type="text" 
                                            value={code}
                                            onChange={(e) => setCode(e.target.value)}
                                            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none font-mono"
                                            placeholder="CODE001"
                                        />
                                        <button 
                                            onClick={generateCode}
                                            className="p-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
                                            title={t('generateCode', language)}
                                            type="button"
                                        >
                                            <Wand2 size={20} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Image Section - Moved here */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <h3 className="text-lg font-semibold text-slate-900 mb-4">{t('recipeImage', language)}</h3>
                        <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center relative bg-slate-50 hover:bg-slate-100 transition-colors">
                            {image ? (
                                <div className="relative group flex justify-center">
                                    <img src={image} alt="Recipe preview" className="max-w-full h-64 object-cover rounded-lg" />
                                    <button 
                                        onClick={() => setImage(null)}
                                        className="absolute top-2 right-2 bg-red-500 text-white p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                        type="button"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            ) : (
                                <div className="py-8 flex flex-col items-center justify-center text-slate-400 cursor-pointer" onClick={() => document.getElementById('imageUpload')?.click()}>
                                    <Upload size={32} className="mb-2" />
                                    <span className="text-sm">{t('clickToUpload', language)}</span>
                                    <span className="text-xs mt-1 text-slate-400">{t('maxSize', language)}</span>
                                </div>
                            )}
                            <input 
                                id="imageUpload"
                                type="file" 
                                accept="image/*" 
                                className="hidden" 
                                onChange={handleImageUpload}
                            />
                        </div>
                    </div>

                    {/* Ingredients Card */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-semibold text-slate-900">{t('ingredients', language)}</h3>
                            <button 
                                onClick={addIngredient}
                                type="button"
                                className="text-teal-600 hover:text-teal-700 text-sm font-medium flex items-center gap-1"
                            >
                                <Plus size={16} /> {t('addIngredient', language)}
                            </button>
                        </div>
                        
                        {/* Header Row for Ingredients */}
                        {recipeIngredients.length > 0 && (
                            <div className="flex gap-3 items-center px-3 py-2 text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                                <div className="flex-1">{t('name', language)}</div>
                                <div className="w-20">{t('quantity', language)}</div>
                                <div className="w-16 text-center">{t('unit', language)}</div>
                                <div className="w-20 text-right">{t('unitCost', language)}</div>
                                <div className="w-8"></div>
                            </div>
                        )}

                        <div className="space-y-3">
                            {recipeIngredients.length === 0 && (
                                <div className="text-center py-8 text-slate-400 bg-slate-50 rounded-lg border border-dashed border-slate-200">
                                    No ingredients added yet
                                </div>
                            )}
                            {recipeIngredients.map((item, idx) => (
                                <div key={idx} className="flex gap-3 items-start p-3 bg-slate-50 rounded-lg border border-slate-100 group">
                                    <div className="flex-1">
                                        <select 
                                            value={item.ingredientId || ''}
                                            onChange={(e) => updateIngredient(idx, 'ingredientId', e.target.value)}
                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 outline-none bg-white"
                                        >
                                            <option value="">{t('selectIngredient', language)}</option>
                                            {ingredients.map(ing => {
                                                const isUsed = usedIngredientIds.has(ing.id) && item.ingredientId !== ing.id;
                                                return (
                                                    <option 
                                                        key={ing.id} 
                                                        value={ing.id}
                                                        className={isUsed ? 'text-slate-400' : ''}
                                                    >
                                                        {ing.name} ({ing.unit}) {isUsed ? t('alreadyAdded', language) : ''}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                        {item.unitCost > 0 && (
                                            <div className="text-xs text-slate-400 mt-1 ml-1">
                                                {t('unitCost', language)}: ${item.unitCost.toFixed(2)}
                                            </div>
                                        )}
                                    </div>
                                    <div className="w-20">
                                        <input 
                                            type="number"
                                            step="0.01" 
                                            value={item.quantity || ''}
                                            onChange={(e) => updateIngredient(idx, 'quantity', parseFloat(e.target.value))}
                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 outline-none"
                                            placeholder="0"
                                        />
                                    </div>
                                    <div className="w-16 flex items-center justify-center px-2 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 h-[38px]">
                                        {item.unit || '-'}
                                    </div>
                                    <div className="w-20 pt-2 text-right text-sm text-slate-600 font-bold">
                                        ${(item.quantity * item.unitCost).toFixed(2)}
                                    </div>
                                    <button 
                                        onClick={() => removeIngredient(idx)}
                                        className="p-2 text-slate-400 hover:text-red-600 transition-colors h-[38px] w-8 flex items-center justify-center"
                                        type="button"
                                        title="Remove ingredient"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            ))}
                        </div>
                        <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center font-bold text-slate-900">
                            <span>{t('totalCost', language)}</span>
                            <span>${totalCost.toFixed(2)}</span>
                        </div>
                    </div>

                    {/* Preparation Card */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-semibold text-slate-900">{t('preparation', language)}</h3>
                            <button 
                                onClick={addStep}
                                type="button"
                                className="text-teal-600 hover:text-teal-700 text-sm font-medium flex items-center gap-1"
                            >
                                <Plus size={16} /> {t('addStep', language)}
                            </button>
                        </div>
                        <div className="space-y-3">
                            {preparation.map((step, idx) => (
                                <div key={idx} className="flex gap-3 items-start">
                                    <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-slate-500 font-bold text-sm flex-shrink-0 mt-1">
                                        {idx + 1}
                                    </div>
                                    <textarea 
                                        value={step}
                                        onChange={(e) => updateStep(idx, e.target.value)}
                                        className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 outline-none resize-y min-h-[80px]"
                                        placeholder={t('describeStep', language)}
                                    />
                                    <button 
                                        onClick={() => removeStep(idx)}
                                        className="p-2 text-slate-400 hover:text-red-600 transition-colors mt-1"
                                        type="button"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Sidebar (Only Tips now) */}
                <div className="space-y-6">
                    <div className="bg-blue-50 p-6 rounded-xl border border-blue-100 sticky top-4">
                        <h4 className="text-blue-800 font-semibold mb-2">{t('tips', language)}</h4>
                        <ul className="text-sm text-blue-600 space-y-2 list-disc list-inside">
                            <li>{t('tip1', language)}</li>
                            <li>{t('tip2', language)}</li>
                            <li>{t('tip3', language)}</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}