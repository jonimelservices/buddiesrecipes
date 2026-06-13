import React, { useState, useRef } from 'react';
import { Ingredient, Recipe, UNITS, Language } from '../types';
import { Search, Plus, Trash2, Edit2, X, Save, AlertCircle, Download, Upload, ArrowUp, ArrowDown, CheckSquare, Square, DollarSign, Percent } from 'lucide-react';
import { t } from '../services/i18n';

interface IngredientManagerProps {
    ingredients: Ingredient[];
    setIngredients: React.Dispatch<React.SetStateAction<Ingredient[]>>;
    recipes: Recipe[];
    userRole: 'admin' | 'user';
    language: Language;
}

export default function IngredientManager({ ingredients, setIngredients, recipes, userRole, language }: IngredientManagerProps) {
    const [search, setSearch] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [usageWarning, setUsageWarning] = useState<Recipe[] | null>(null);
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
    
    // Bulk Actions State
    const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
    const [isBulkUpdateOpen, setIsBulkUpdateOpen] = useState(false);
    const [bulkUpdateType, setBulkUpdateType] = useState<'percent' | 'fixed'>('percent');
    const [bulkUpdateValue, setBulkUpdateValue] = useState('');

    const fileInputRef = useRef<HTMLInputElement>(null);
    
    // Form State
    const [name, setName] = useState('');
    const [unit, setUnit] = useState('');
    const [unitCost, setUnitCost] = useState('');
    const [error, setError] = useState('');

    const toggleSort = () => {
        setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    };

    const filteredIngredients = ingredients
        .filter(i => i.name.toLowerCase().includes(search.toLowerCase()))
        .sort((a, b) => {
            const comparison = a.name.localeCompare(b.name);
            return sortOrder === 'asc' ? comparison : -comparison;
        });

    // --- Bulk Selection Handlers ---

    const toggleSelectAll = () => {
        if (selectedIds.size === filteredIngredients.length && filteredIngredients.length > 0) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(filteredIngredients.map(i => i.id)));
        }
    };

    const toggleSelectOne = (id: number) => {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        setSelectedIds(newSet);
    };

    const handleBulkDelete = () => {
        const idsToDelete: number[] = Array.from(selectedIds);
        
        // Check conflicts
        const usedRecipes: Recipe[] = [];
        const usedIngredientIds: Set<number> = new Set();

        idsToDelete.forEach(id => {
             const conflictingRecipes = recipes.filter(r => r.ingredients.some(ri => ri.ingredientId === id));
             if (conflictingRecipes.length > 0) {
                 usedIngredientIds.add(id);
                 conflictingRecipes.forEach(r => {
                     if (!usedRecipes.some(ur => ur.id === r.id)) {
                         usedRecipes.push(r);
                     }
                 });
             }
        });

        if (usedRecipes.length > 0) {
            setUsageWarning(usedRecipes);
            // Optionally, we could delete the unused ones automatically, 
            // but usually it's safer to cancel the whole operation or ask.
            // Let's remove the unused ones and update selection.
            const deletableIds = idsToDelete.filter(id => !usedIngredientIds.has(id));
            if (deletableIds.length > 0) {
                 if (window.confirm(`${t('bulkDeleteConflict', language)} (${deletableIds.length} deleted, ${usedIngredientIds.size} skipped)`)) {
                    setIngredients(prev => prev.filter(i => !deletableIds.includes(i.id)));
                    setSelectedIds(new Set());
                 }
            }
            return;
        }

        if (window.confirm(t('bulkDeleteConfirm', language))) {
            setIngredients(prev => prev.filter(i => !selectedIds.has(i.id)));
            setSelectedIds(new Set());
        }
    };

    const handleBulkUpdate = (e: React.FormEvent) => {
        e.preventDefault();
        const val = parseFloat(bulkUpdateValue);
        if (isNaN(val)) return;

        setIngredients(prev => prev.map(ing => {
            if (selectedIds.has(ing.id)) {
                let newCost = ing.unitCost;
                if (bulkUpdateType === 'fixed') {
                    newCost = val;
                } else {
                    // Percentage increase/decrease
                    newCost = ing.unitCost * (1 + (val / 100));
                }
                return { ...ing, unitCost: Math.max(0, parseFloat(newCost.toFixed(2))) };
            }
            return ing;
        }));
        
        setIsBulkUpdateOpen(false);
        setBulkUpdateValue('');
        setSelectedIds(new Set());
    };

    // --- End Bulk Handlers ---

    const handleOpenModal = (ingredient?: Ingredient) => {
        if (ingredient) {
            setEditingId(ingredient.id);
            setName(ingredient.name);
            setUnit(ingredient.unit);
            setUnitCost(ingredient.unitCost.toString());
        } else {
            setEditingId(null);
            setName('');
            setUnit('');
            setUnitCost('');
        }
        setError('');
        setIsModalOpen(true);
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!name || !unit || !unitCost) {
            setError('All fields are required');
            return;
        }

        const cost = parseFloat(unitCost);
        if (isNaN(cost) || cost < 0) {
            setError('Invalid cost value');
            return;
        }

        // Validate Unit against predefined list
        if (!UNITS.includes(unit)) {
            setError('Invalid unit selected');
            return;
        }

        // Check duplicates
        const duplicate = ingredients.find(i => 
            i.name.toLowerCase() === name.toLowerCase() && 
            i.unit.toLowerCase() === unit.toLowerCase() && 
            i.id !== editingId
        );

        if (duplicate) {
            setError('Ingredient with this name and unit already exists');
            return;
        }

        if (editingId) {
            // When editing, preserve the original unit
            setIngredients(prev => prev.map(i => i.id === editingId ? {
                ...i, name, unitCost: cost, isUserCreated: true
            } : i));
        } else {
            const newId = ingredients.length > 0 ? Math.max(...ingredients.map(i => i.id)) + 1 : 1;
            setIngredients(prev => [...prev, {
                id: newId, name, unit, unitCost: cost, isUserCreated: true
            }]);
        }

        setIsModalOpen(false);
    };

    const handleDeleteFromModal = () => {
        if (!editingId) return;

        // Check if ingredient is used in any recipes
        const usedInRecipes = recipes.filter(r => 
            r.ingredients.some(ri => ri.ingredientId === editingId)
        );

        if (usedInRecipes.length > 0) {
            setUsageWarning(usedInRecipes);
            return;
        }

        if (window.confirm(t('deleteConfirm', language))) {
            setIngredients(prev => prev.filter(i => i.id !== editingId));
            setIsModalOpen(false);
        }
    };

    const handleDownloadCSV = () => {
        const headers = ['Name', 'Unit', 'Unit Cost'];
        const rows = ingredients.map(ing => [
            `"${ing.name.replace(/"/g, '""')}"`,
            ing.unit,
            ing.unitCost.toFixed(2)
        ]);
        const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
        
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `ingredients_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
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
        const newIngredients: Ingredient[] = [];
        let addedCount = 0;
        let skippedCount = 0;
        
        let currentMaxId = ingredients.length > 0 ? Math.max(...ingredients.map(i => i.id)) : 0;

        let startIndex = 0;
        if (lines.length > 0 && lines[0].toLowerCase().includes('name') && lines[0].toLowerCase().includes('unit')) {
            startIndex = 1;
        }

        for (let i = startIndex; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;
            
            const parts = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(p => p.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
            
            if (parts.length >= 3) {
                const name = parts[0];
                const unit = parts[1];
                const costStr = parts[2];
                const cost = parseFloat(costStr);
                
                if (name && unit && !isNaN(cost)) {
                    const exists = ingredients.find(ing => 
                        ing.name.toLowerCase() === name.toLowerCase() && 
                        ing.unit.toLowerCase() === unit.toLowerCase()
                    ) || newIngredients.find(ing => 
                         ing.name.toLowerCase() === name.toLowerCase() && 
                        ing.unit.toLowerCase() === unit.toLowerCase()
                    );

                    if (!exists) {
                        currentMaxId++;
                        newIngredients.push({
                            id: currentMaxId,
                            name,
                            unit,
                            unitCost: cost,
                            isUserCreated: true
                        });
                        addedCount++;
                    } else {
                        skippedCount++;
                    }
                }
            }
        }

        if (newIngredients.length > 0) {
            setIngredients(prev => [...prev, ...newIngredients]);
            alert(`${t('csvSuccess', language)} (+${addedCount})`);
        } else {
            alert(t('csvError', language));
        }
    };

    const isIngredientUsed = (id: number | null) => {
        if (!id) return false;
        return recipes.some(r => r.ingredients.some(ri => ri.ingredientId === id));
    };

    return (
        <div className="space-y-6 pb-20 relative">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900">{t('ingredients', language)}</h2>
                    <p className="text-slate-500 text-sm mt-1">{t('manageInventory', language)}</p>
                </div>
                {userRole === 'admin' && (
                    <div className="flex flex-wrap gap-2">
                        <button 
                            onClick={handleDownloadCSV}
                            className="bg-white text-slate-700 border border-slate-300 px-3 py-2 rounded-lg font-medium hover:bg-slate-50 transition-colors flex items-center gap-2 text-sm"
                            title="Download CSV"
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
                                className="bg-white text-slate-700 border border-slate-300 px-3 py-2 rounded-lg font-medium hover:bg-slate-50 transition-colors flex items-center gap-2 text-sm"
                                title="Upload CSV"
                            >
                                <Upload size={18} /> <span className="hidden sm:inline">{t('import', language)}</span>
                            </button>
                        </div>
                        <button 
                            onClick={() => handleOpenModal()}
                            className="bg-teal-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-teal-700 transition-colors flex items-center gap-2 text-sm"
                        >
                            <Plus size={18} /> {t('addIngredient', language)}
                        </button>
                    </div>
                )}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col">
                <div className="p-4 border-b border-slate-200">
                    <div className="relative max-w-md">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input 
                            type="text" 
                            placeholder={t('searchIngredients', language)} 
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-500 font-medium">
                            <tr>
                                {userRole === 'admin' && (
                                    <th className="px-6 py-3 w-10">
                                        <button 
                                            onClick={toggleSelectAll}
                                            className="text-slate-400 hover:text-slate-600 transition-colors"
                                        >
                                            {selectedIds.size === filteredIngredients.length && filteredIngredients.length > 0 ? (
                                                <CheckSquare size={20} className="text-teal-600" />
                                            ) : (
                                                <Square size={20} />
                                            )}
                                        </button>
                                    </th>
                                )}
                                <th 
                                    className="px-6 py-3 cursor-pointer hover:bg-slate-100 transition-colors group select-none"
                                    onClick={toggleSort}
                                >
                                    <div className="flex items-center gap-1">
                                        {t('name', language)}
                                        {sortOrder === 'asc' ? <ArrowUp size={14} className="text-slate-400" /> : <ArrowDown size={14} className="text-slate-400" />}
                                    </div>
                                </th>
                                <th className="px-6 py-3">{t('unit', language)}</th>
                                <th className="px-6 py-3">{t('unitCost', language)}</th>
                                <th className="px-6 py-3 text-center">{t('recipesUsed', language)}</th>
                                {userRole === 'admin' && <th className="px-6 py-3 text-right">{t('actions', language)}</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredIngredients.map((ing) => {
                                const usageCount = recipes.filter(r => r.ingredients.some(ri => ri.ingredientId === ing.id)).length;
                                const isSelected = selectedIds.has(ing.id);
                                return (
                                    <tr key={ing.id} className={`hover:bg-slate-50 group ${isSelected ? 'bg-teal-50/50' : ''}`}>
                                        {userRole === 'admin' && (
                                            <td className="px-6 py-3">
                                                <button 
                                                    onClick={() => toggleSelectOne(ing.id)}
                                                    className="text-slate-400 hover:text-slate-600 transition-colors"
                                                >
                                                    {isSelected ? (
                                                        <CheckSquare size={20} className="text-teal-600" />
                                                    ) : (
                                                        <Square size={20} />
                                                    )}
                                                </button>
                                            </td>
                                        )}
                                        <td className="px-6 py-3 font-medium text-slate-900">{ing.name}</td>
                                        <td className="px-6 py-3">
                                            <span className="px-2 py-1 bg-slate-100 rounded text-xs font-mono text-slate-600">{ing.unit}</span>
                                        </td>
                                        <td className="px-6 py-3 text-slate-700">${ing.unitCost.toFixed(2)}</td>
                                        <td className="px-6 py-3 text-center">
                                            <span className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-medium ${usageCount > 0 ? 'bg-blue-50 text-blue-700' : 'text-slate-400'}`}>
                                                {usageCount}
                                            </span>
                                        </td>
                                        {userRole === 'admin' && (
                                            <td className="px-6 py-3 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <button 
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); handleOpenModal(ing); }}
                                                        className="p-2 text-teal-600 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors border border-teal-100"
                                                        title="Edit"
                                                    >
                                                        <Edit2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                );
                            })}
                            {filteredIngredients.length === 0 && (
                                <tr>
                                    <td colSpan={userRole === 'admin' ? 6 : 4} className="px-6 py-8 text-center text-slate-400">
                                        No ingredients found matching "{search}"
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <div className="p-4 border-t border-slate-200 bg-slate-50 text-xs text-slate-500 flex justify-between">
                    <span>{t('totalItems', language)}: {filteredIngredients.length}</span>
                    <span>{t('averageCost', language)}: ${filteredIngredients.length > 0 ? (filteredIngredients.reduce((a,b) => a + b.unitCost, 0) / filteredIngredients.length).toFixed(2) : '0.00'}</span>
                </div>
            </div>

            {/* Floating Bulk Action Bar */}
            {selectedIds.size > 0 && userRole === 'admin' && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-6 py-3 rounded-xl shadow-xl flex items-center gap-6 animate-in slide-in-from-bottom-6 duration-300">
                    <span className="font-medium text-sm border-r border-slate-700 pr-6">
                        {selectedIds.size} {t('selected', language)}
                    </span>
                    <div className="flex gap-2">
                        <button 
                            onClick={() => setIsBulkUpdateOpen(true)}
                            className="bg-teal-600 hover:bg-teal-500 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                        >
                            <DollarSign size={16} /> {t('updateCost', language)}
                        </button>
                        <button 
                            onClick={handleBulkDelete}
                            className="bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                        >
                            <Trash2 size={16} /> {t('deleteSelected', language)}
                        </button>
                    </div>
                    <button 
                        onClick={() => setSelectedIds(new Set())}
                        className="text-slate-400 hover:text-white transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>
            )}

            {/* Edit/Add Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
                            <h3 className="text-lg font-bold text-slate-900">{editingId ? t('editIngredient', language) : t('addIngredient', language)}</h3>
                            <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleSave} className="p-6 space-y-4">
                            {error && (
                                <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg flex items-center gap-2">
                                    <AlertCircle size={16} /> {error}
                                </div>
                            )}
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">{t('name', language)}</label>
                                <input 
                                    type="text" 
                                    value={name}
                                    onChange={e => setName(e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                    placeholder="e.g. Olive Oil"
                                    autoFocus
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-2">
                                        {t('unit', language)}
                                        {editingId && (
                                            <span className="text-amber-500 cursor-help" title={t('lockedUnitHelp', language)}>
                                                <AlertCircle size={14} />
                                            </span>
                                        )}
                                    </label>
                                    <select 
                                        value={unit}
                                        onChange={e => setUnit(e.target.value)}
                                        className={`w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none bg-white ${
                                            editingId ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''
                                        }`}
                                        disabled={!!editingId}
                                    >
                                        <option value="">Select...</option>
                                        {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                                    </select>
                                    {editingId && (
                                        <p className="text-xs text-amber-600 mt-1">{t('lockedUnit', language)}</p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">{t('unitCost', language)} ($)</label>
                                    <input 
                                        type="number" 
                                        step="0.01"
                                        min="0"
                                        value={unitCost}
                                        onChange={e => setUnitCost(e.target.value)}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                        placeholder="0.00"
                                    />
                                </div>
                            </div>
                            <div className="pt-4 flex justify-between items-center gap-3">
                                <button 
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-4 py-2 text-slate-700 hover:bg-slate-50 rounded-lg font-medium transition-colors"
                                >
                                    {t('cancel', language)}
                                </button>
                                
                                {editingId && (
                                    <button 
                                        type="button"
                                        onClick={handleDeleteFromModal}
                                        className="px-4 py-2 text-red-600 hover:bg-red-50 border border-transparent hover:border-red-100 rounded-lg font-medium transition-colors flex items-center gap-2 mr-auto ml-2"
                                        title="Delete this ingredient"
                                    >
                                        <Trash2 size={18} /> {t('delete', language)}
                                    </button>
                                )}

                                <button 
                                    type="submit"
                                    className="bg-teal-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-teal-700 transition-colors flex items-center gap-2 ml-auto"
                                >
                                    <Save size={18} /> {t('saveIngredient', language)}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Bulk Update Modal */}
            {isBulkUpdateOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[55] p-4">
                     <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
                            <h3 className="text-lg font-bold text-slate-900">{t('bulkUpdateTitle', language)}</h3>
                            <button onClick={() => setIsBulkUpdateOpen(false)} className="text-slate-400 hover:text-slate-600">
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleBulkUpdate} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">{t('updateType', language)}</label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setBulkUpdateType('percent')}
                                        className={`px-3 py-2 rounded-lg text-sm font-medium border flex items-center justify-center gap-2 transition-all ${
                                            bulkUpdateType === 'percent' 
                                            ? 'bg-teal-50 border-teal-200 text-teal-700' 
                                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                        }`}
                                    >
                                        <Percent size={16} /> {t('percentage', language)}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBulkUpdateType('fixed')}
                                        className={`px-3 py-2 rounded-lg text-sm font-medium border flex items-center justify-center gap-2 transition-all ${
                                            bulkUpdateType === 'fixed' 
                                            ? 'bg-teal-50 border-teal-200 text-teal-700' 
                                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                        }`}
                                    >
                                        <DollarSign size={16} /> {t('fixedPrice', language)}
                                    </button>
                                </div>
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">{t('value', language)}</label>
                                <div className="relative">
                                    <input 
                                        type="number" 
                                        step="0.01"
                                        value={bulkUpdateValue}
                                        onChange={e => setBulkUpdateValue(e.target.value)}
                                        className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                        placeholder={bulkUpdateType === 'percent' ? "e.g. 10 for +10%" : "e.g. 2.50"}
                                        autoFocus
                                    />
                                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                                        {bulkUpdateType === 'percent' ? <Percent size={16} /> : <DollarSign size={16} />}
                                    </div>
                                </div>
                                <p className="text-xs text-slate-500 mt-1">
                                    {bulkUpdateType === 'percent' 
                                     ? "Enter positive for increase, negative for decrease (e.g. -10)." 
                                     : "Sets all selected items to this exact price."}
                                </p>
                            </div>

                            <button 
                                type="submit"
                                className="w-full bg-teal-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-teal-700 transition-colors mt-4"
                            >
                                {t('apply', language)}
                            </button>
                        </form>
                     </div>
                </div>
            )}

            {/* Warning Modal */}
            {usageWarning && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 text-center">
                            <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4 text-amber-600">
                                <AlertCircle size={24} />
                            </div>
                            <h3 className="text-lg font-bold text-slate-900 mb-2">{t('cannotDelete', language)}</h3>
                            <p className="text-slate-500 mb-4 text-sm">
                                {t('cannotDeleteMsg', language)}
                            </p>
                            <div className="bg-slate-50 rounded-lg p-3 text-left max-h-40 overflow-y-auto mb-6 text-sm border border-slate-100">
                                <ul className="list-disc list-inside space-y-1 text-slate-700">
                                    {usageWarning.map(r => (
                                        <li key={r.id} className="truncate">{r.name}</li>
                                    ))}
                                </ul>
                            </div>
                            <button 
                                onClick={() => setUsageWarning(null)}
                                className="w-full bg-slate-900 text-white px-4 py-2 rounded-lg font-medium hover:bg-slate-800 transition-colors"
                            >
                                {t('understood', language)}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}