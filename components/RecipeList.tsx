
import React, { useState, useRef } from 'react';
import { Recipe, Ingredient, Language } from '../types';
import { Search, Plus, Trash2, Edit2, FileText, Download, Upload, Store } from 'lucide-react';
import { t } from '../services/i18n';

interface RecipeListProps {
    recipes: Recipe[];
    ingredients: Ingredient[];
    categories: string[];
    onAddRecipe: () => void;
    onEditRecipe: (recipe: Recipe) => void;
    onDeleteRecipe: (id: number) => void;
    onImportRecipes: (recipes: Recipe[]) => void;
    userRole: 'admin' | 'user';
    language: Language;
}

export default function RecipeList({ recipes, ingredients, categories, onAddRecipe, onEditRecipe, onDeleteRecipe, onImportRecipes, userRole, language }: RecipeListProps) {
    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [sortBy, setSortBy] = useState<'name' | 'cost' | 'date'>('name');
    const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const filteredRecipes = recipes
        .filter(recipe => {
            const matchesSearch = recipe.name.toLowerCase().includes(search.toLowerCase()) || 
                                  recipe.code.toLowerCase().includes(search.toLowerCase());
            const matchesCategory = categoryFilter ? recipe.category === categoryFilter : true;
            return matchesSearch && matchesCategory;
        })
        .sort((a, b) => {
            if (sortBy === 'name') return a.name.localeCompare(b.name);
            if (sortBy === 'date') return new Date(b.dateCreated).getTime() - new Date(a.dateCreated).getTime();
            if (sortBy === 'cost') {
                const costA = a.ingredients.reduce((sum, i) => sum + (i.quantity * i.unitCost), 0);
                const costB = b.ingredients.reduce((sum, i) => sum + (i.quantity * i.unitCost), 0);
                return costA - costB;
            }
            return 0;
        });

    const calculateCost = (recipe: Recipe) => {
        return recipe.ingredients.reduce((sum, i) => sum + (i.quantity * i.unitCost), 0);
    };

    const handlePrint = () => {
        window.print();
    };

    // --- CSV Helper Functions ---

    const escapeCSV = (str: string) => {
        if (!str) return '';
        const stringified = String(str);
        if (stringified.includes(',') || stringified.includes('"') || stringified.includes('\n')) {
            return `"${stringified.replace(/"/g, '""')}"`;
        }
        return stringified;
    };

    const generateCSV = (recipesToExport: Recipe[]) => {
        const headers = ['Name', 'Code', 'Category', 'Store', 'Ingredients', 'Preparation'];
        
        const rows = recipesToExport.map(r => {
            const ingredientsStr = r.ingredients.map(i => 
                `${i.name}:${i.quantity}:${i.unit}:${i.unitCost}`
            ).join('|');

            const prepStr = r.preparation.join('|');

            return [
                escapeCSV(r.name),
                escapeCSV(r.code),
                escapeCSV(r.category),
                escapeCSV(r.store || ''),
                escapeCSV(ingredientsStr),
                escapeCSV(prepStr)
            ].join(',');
        });

        return [headers.join(','), ...rows].join('\n');
    };

    const downloadCSV = (content: string, filename: string) => {
        const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleExportAll = () => {
        const csv = generateCSV(recipes);
        downloadCSV(csv, `all_recipes_${new Date().toISOString().split('T')[0]}.csv`);
    };

    const handleExportSingle = (recipe: Recipe) => {
        const csv = generateCSV([recipe]);
        downloadCSV(csv, `${recipe.code}_${recipe.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.csv`);
    };

    const handleUploadCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result as string;
            processCSV(text);
        };
        reader.readAsText(file);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const processCSV = (text: string) => {
        const lines = text.split(/\r\n|\n/);
        const newRecipes: Recipe[] = [];
        let addedCount = 0;
        let skippedCount = 0;
        let errors = 0;

        let startIndex = 0;
        if (lines.length > 0 && lines[0].toLowerCase().includes('name') && lines[0].toLowerCase().includes('code')) {
            startIndex = 1;
        }

        for (let i = startIndex; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;

            const parts = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(p => p.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));

            if (parts.length >= 5) {
                let name, code, category, store, ingStr, prepStr;
                
                if (parts.length >= 6) {
                     [name, code, category, store, ingStr, prepStr] = parts;
                } else {
                     [name, code, category, ingStr, prepStr] = parts;
                     store = '';
                }

                if (!name || !code) {
                    errors++;
                    continue;
                }

                if (recipes.some(r => r.code === code) || newRecipes.some(r => r.code === code)) {
                    skippedCount++;
                    continue;
                }

                const parsedIngredients = ingStr.split('|').map(item => {
                    const [iName, iQty, iUnit, iCost] = item.split(':');
                    const existingIng = ingredients.find(ing => ing.name.toLowerCase() === iName?.toLowerCase());
                    
                    return {
                        ingredientId: existingIng ? existingIng.id : null,
                        name: iName || 'Unknown',
                        quantity: parseFloat(iQty) || 0,
                        unit: iUnit || '',
                        unitCost: parseFloat(iCost) || 0
                    };
                }).filter(i => i.name !== 'Unknown');

                const parsedPrep = prepStr.split('|');

                newRecipes.push({
                    id: 0,
                    name,
                    code,
                    category,
                    store: store || undefined,
                    dateCreated: new Date().toISOString(),
                    isUserCreated: true,
                    image: null,
                    ingredients: parsedIngredients,
                    preparation: parsedPrep
                });
                addedCount++;
            } else {
                errors++;
            }
        }

        if (newRecipes.length > 0) {
            onImportRecipes(newRecipes);
            alert(`Successfully imported ${addedCount} recipes.\nSkipped ${skippedCount} duplicates.\nErrors: ${errors}`);
        } else {
            alert(`No valid new recipes found.\nSkipped ${skippedCount} duplicates.\nErrors: ${errors}`);
        }
    };


    if (selectedRecipe) {
        const totalCost = calculateCost(selectedRecipe);
        return (
            <div className="space-y-6 animate-in fade-in duration-300">
                <div className="flex items-center justify-between no-print">
                    <button 
                        onClick={() => setSelectedRecipe(null)}
                        className="text-slate-500 hover:text-slate-800 font-medium flex items-center gap-2 transition-colors"
                    >
                        ← {t('backToRecipes', language)}
                    </button>
                    <div className="flex gap-2">
                        <button onClick={() => handleExportSingle(selectedRecipe)} className="btn-secondary flex items-center gap-2" title="Download CSV">
                            <Download size={18} /> {t('exportCSV', language)}
                        </button>
                        <button onClick={handlePrint} className="btn-secondary flex items-center gap-2">
                            <FileText size={18} /> {t('print', language)}
                        </button>
                        {userRole === 'admin' && (
                            <>
                                <button onClick={() => onEditRecipe(selectedRecipe)} className="btn-primary flex items-center gap-2">
                                    <Edit2 size={18} /> {t('edit', language)}
                                </button>
                            </>
                        )}
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden print:shadow-none print:border-none">
                    <div className="p-8">
                        <div className="flex flex-col md:flex-row gap-8 items-start">
                            {selectedRecipe.image && (
                                <div className="w-full md:w-64 h-64 rounded-xl overflow-hidden flex-shrink-0 border border-slate-100 bg-slate-50">
                                    <img src={selectedRecipe.image} alt={selectedRecipe.name} className="w-full h-full object-cover" />
                                </div>
                            )}
                            <div className="flex-1 w-full">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h1 className="text-3xl font-bold text-slate-900 mb-2">{selectedRecipe.name}</h1>
                                        <div className="flex flex-wrap gap-3 mb-4">
                                            <span className="px-3 py-1 bg-teal-50 text-teal-700 rounded-full text-sm font-medium border border-teal-100">
                                                {selectedRecipe.category}
                                            </span>
                                            {selectedRecipe.store && (
                                                <span className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-sm font-medium border border-indigo-100 flex items-center gap-1">
                                                    <Store size={12} /> {selectedRecipe.store}
                                                </span>
                                            )}
                                            <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-sm font-mono">
                                                {selectedRecipe.code}
                                            </span>
                                            <span className="px-3 py-1 bg-amber-50 text-amber-700 rounded-full text-sm font-medium border border-amber-100">
                                                ${totalCost.toFixed(2)}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="grid md:grid-cols-2 gap-8 mt-6">
                                    <div>
                                        <h3 className="text-lg font-semibold text-slate-900 mb-4 border-b border-slate-100 pb-2">{t('ingredients', language)}</h3>
                                        <div className="space-y-3">
                                            {selectedRecipe.ingredients.map((ing, idx) => (
                                                <div key={idx} className="flex justify-between text-sm py-2 border-b border-slate-50 hover:bg-slate-50 px-2 rounded">
                                                    <span className="text-slate-700 font-medium">{ing.name}</span>
                                                    <div className="text-slate-500">
                                                        <span>{ing.quantity} {ing.unit}</span>
                                                        <span className="ml-4 min-w-[60px] inline-block text-right text-slate-400">
                                                            ${(ing.quantity * ing.unitCost).toFixed(2)}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                            <div className="flex justify-between pt-4 font-bold text-slate-900 text-lg px-2">
                                                <span>{t('totalCost', language)}</span>
                                                <span>${totalCost.toFixed(2)}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <h3 className="text-lg font-semibold text-slate-900 mb-4 border-b border-slate-100 pb-2">{t('preparation', language)}</h3>
                                        <ol className="list-decimal list-inside space-y-4 text-slate-700">
                                            {selectedRecipe.preparation.map((step, idx) => (
                                                <li key={idx} className="pl-2 leading-relaxed marker:text-teal-600 marker:font-bold">
                                                    <span className="ml-1">{step}</span>
                                                </li>
                                            ))}
                                        </ol>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <h2 className="text-2xl font-bold text-slate-900">{t('recipes', language)}</h2>
                {userRole === 'admin' && (
                    <div className="flex flex-wrap gap-2">
                         <button 
                            onClick={handleExportAll}
                            className="btn-secondary flex items-center gap-2 text-sm"
                            title="Download All Recipes as CSV"
                        >
                            <Download size={18} /> <span className="hidden sm:inline">{t('exportAll', language)}</span>
                        </button>
                        <div className="relative">
                            <input 
                                type="file" 
                                ref={fileInputRef}
                                onChange={handleUploadCSV}
                                accept=".csv"
                                className="hidden"
                            />
                            <button 
                                onClick={() => fileInputRef.current?.click()}
                                className="btn-secondary flex items-center gap-2 text-sm"
                                title="Import Recipes from CSV"
                            >
                                <Upload size={18} /> <span className="hidden sm:inline">{t('import', language)}</span>
                            </button>
                        </div>
                        <button onClick={onAddRecipe} className="btn-primary flex items-center gap-2">
                            <Plus size={20} /> {t('addRecipe', language)}
                        </button>
                    </div>
                )}
            </div>

            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                    <input 
                        type="text" 
                        placeholder={t('searchRecipes', language)}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                    />
                </div>
                <div className="flex gap-2 w-full md:w-auto">
                    <select 
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="px-4 py-2 border border-slate-200 rounded-lg bg-white focus:ring-2 focus:ring-teal-500 outline-none flex-1 md:w-48"
                    >
                        <option value="">{t('allCategories', language)}</option>
                        {categories.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <select 
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as any)}
                        className="px-4 py-2 border border-slate-200 rounded-lg bg-white focus:ring-2 focus:ring-teal-500 outline-none flex-1 md:w-48"
                    >
                        <option value="name">{t('sortName', language)}</option>
                        <option value="cost">{t('sortCost', language)}</option>
                        <option value="date">{t('sortDate', language)}</option>
                    </select>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredRecipes.map(recipe => {
                    const cost = calculateCost(recipe);
                    return (
                        <div 
                            key={recipe.id} 
                            onClick={() => setSelectedRecipe(recipe)}
                            className="group bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-md hover:border-teal-200 transition-all cursor-pointer flex flex-col"
                        >
                            <div className="p-5 flex-1">
                                <div className="flex justify-between items-start mb-2">
                                    <span className="text-xs font-mono text-slate-400 bg-slate-50 px-2 py-1 rounded border border-slate-100">{recipe.code}</span>
                                    <div className="flex flex-wrap gap-1 justify-end">
                                        {recipe.store && (
                                            <span className="text-[10px] font-bold uppercase text-indigo-700 bg-indigo-50 px-2 py-1 rounded border border-indigo-100 flex items-center gap-1" title={recipe.store}>
                                                <Store size={10} />
                                                <span className="max-w-[60px] truncate">{recipe.store}</span>
                                            </span>
                                        )}
                                        <span className="text-[10px] font-bold uppercase text-teal-700 bg-teal-50 px-2 py-1 rounded border border-teal-100">{recipe.category}</span>
                                    </div>
                                </div>
                                <h3 className="text-lg font-bold text-slate-900 mb-1 group-hover:text-teal-600 transition-colors">{recipe.name}</h3>
                                <p className="text-sm text-slate-500 mb-4">
                                    {recipe.ingredients.length} {t('ingredientsCount', language)} • {recipe.preparation.length} {t('stepsCount', language)}
                                </p>
                                <div className="flex justify-between items-end">
                                    <div className="text-2xl font-bold text-slate-800">
                                        ${cost.toFixed(2)}
                                    </div>
                                    {recipe.image && (
                                        <div className="w-12 h-12 rounded-lg bg-slate-100 overflow-hidden ring-1 ring-slate-200">
                                            <img src={recipe.image} alt="" className="w-full h-full object-cover" />
                                        </div>
                                    )}
                                </div>
                            </div>
                            {userRole === 'admin' && (
                                <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); onEditRecipe(recipe); }}
                                        className="p-2 text-slate-500 hover:text-teal-600 hover:bg-white rounded-lg transition-colors"
                                        title={t('edit', language)}
                                    >
                                        <Edit2 size={16} />
                                    </button>
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); onDeleteRecipe(recipe.id); }}
                                        className="p-2 text-slate-500 hover:text-red-600 hover:bg-white rounded-lg transition-colors"
                                        title={t('delete', language)}
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
            
            {filteredRecipes.length === 0 && (
                <div className="text-center py-20 bg-white rounded-xl border border-slate-200 border-dashed">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-slate-50 text-slate-300 mb-4">
                        <Search size={32} />
                    </div>
                    <h3 className="text-lg font-medium text-slate-900">{t('noRecipesFound', language)}</h3>
                    <p className="text-slate-500 max-w-sm mx-auto mt-2">
                        {t('tryAdjusting', language)}
                    </p>
                    {userRole === 'admin' && (
                        <button onClick={onAddRecipe} className="mt-6 btn-primary inline-flex items-center gap-2">
                            <Plus size={20} /> {t('addRecipe', language)}
                        </button>
                    )}
                </div>
            )}

            <style>{`
                .btn-primary {
                    @apply bg-teal-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-teal-700 transition-colors;
                }
                .btn-secondary {
                    @apply bg-white text-slate-700 px-4 py-2 rounded-lg font-medium border border-slate-200 hover:bg-slate-50 transition-colors;
                }
            `}</style>
        </div>
    );
}
