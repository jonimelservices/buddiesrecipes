import React, { useState } from 'react';
import { Recipe, Language } from '../types';
import { Plus, Trash2, Edit2, X, Save, AlertCircle, Tag } from 'lucide-react';
import { t } from '../services/i18n';

interface CategoryManagerProps {
    categories: string[];
    recipes: Recipe[];
    onAdd: (category: string) => void;
    onUpdate: (oldName: string, newName: string) => void;
    onDelete: (category: string) => void;
    userRole: 'admin' | 'user';
    language: Language;
}

export default function CategoryManager({ categories, recipes, onAdd, onUpdate, onDelete, userRole, language }: CategoryManagerProps) {
    const [newCategory, setNewCategory] = useState('');
    const [editingCategory, setEditingCategory] = useState<string | null>(null);
    const [editValue, setEditValue] = useState('');
    const [error, setError] = useState('');

    const handleAdd = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = newCategory.trim().toUpperCase();
        if (!trimmed) return;
        
        if (categories.includes(trimmed)) {
            setError(t('catExists', language));
            return;
        }

        onAdd(trimmed);
        setNewCategory('');
        setError('');
    };

    const startEdit = (category: string) => {
        setEditingCategory(category);
        setEditValue(category);
        setError('');
    };

    const handleUpdate = () => {
        const trimmed = editValue.trim().toUpperCase();
        if (!trimmed) return;

        if (trimmed !== editingCategory && categories.includes(trimmed)) {
            setError(t('catExists', language));
            return;
        }

        if (editingCategory) {
            onUpdate(editingCategory, trimmed);
        }
        setEditingCategory(null);
        setEditValue('');
        setError('');
    };

    const handleDelete = (category: string) => {
        const usageCount = recipes.filter(r => r.category === category).length;
        let confirmed = false;
        
        if (usageCount > 0) {
            confirmed = window.confirm(t('deleteCatUsedConfirm', language));
        } else {
            confirmed = window.confirm(`${t('deleteCatConfirm', language)} "${category}"?`);
        }
        
        if (confirmed) {
            onDelete(category);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold text-slate-900">{t('catManagement', language)}</h2>
                <p className="text-slate-500 text-sm mt-1">{t('catSubtitle', language)}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Add New */}
                {userRole === 'admin' && (
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
                        <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                            <Plus size={20} className="text-teal-600" /> {t('addCategory', language)}
                        </h3>
                        <form onSubmit={handleAdd} className="space-y-4">
                            {error && !editingCategory && (
                                <div className="text-sm text-red-600 flex items-center gap-2 bg-red-50 p-2 rounded">
                                    <AlertCircle size={14} /> {error}
                                </div>
                            )}
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">{t('catName', language)}</label>
                                <input 
                                    type="text" 
                                    value={newCategory}
                                    onChange={e => setNewCategory(e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                    placeholder="e.g. SPECIALS"
                                    style={{ textTransform: 'uppercase' }}
                                />
                            </div>
                            <button 
                                type="submit"
                                disabled={!newCategory.trim()}
                                className="w-full bg-teal-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-teal-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {t('addCategory', language)}
                            </button>
                        </form>
                    </div>
                )}

                {/* List */}
                <div className="md:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="p-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
                        <span className="font-medium text-slate-700">{t('existingCats', language)} ({categories.length})</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {categories.map(cat => (
                            <div key={cat} className="p-4 flex items-center justify-between hover:bg-slate-50 group">
                                {editingCategory === cat ? (
                                    <div className="flex-1 flex items-center gap-3 pr-4">
                                        <input 
                                            type="text" 
                                            value={editValue}
                                            onChange={e => setEditValue(e.target.value)}
                                            className="flex-1 px-3 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-teal-500 outline-none uppercase"
                                            autoFocus
                                        />
                                        <button onClick={handleUpdate} className="text-teal-600 hover:bg-teal-50 p-1 rounded">
                                            <Save size={18} />
                                        </button>
                                        <button onClick={() => setEditingCategory(null)} className="text-slate-400 hover:bg-slate-100 p-1 rounded">
                                            <X size={18} />
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400">
                                                <Tag size={16} />
                                            </div>
                                            <span className="font-medium text-slate-700">{cat}</span>
                                            <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                                                {recipes.filter(r => r.category === cat).length} recipes
                                            </span>
                                        </div>
                                        {userRole === 'admin' && (
                                            <div className="flex gap-2">
                                                <button 
                                                    onClick={() => startEdit(cat)}
                                                    className="p-2 text-slate-400 hover:text-teal-600 hover:bg-slate-100 rounded-lg transition-colors"
                                                    title={t('edit', language)}
                                                >
                                                    <Edit2 size={16} />
                                                </button>
                                                <button 
                                                    onClick={() => handleDelete(cat)}
                                                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-slate-100 rounded-lg transition-colors"
                                                    title={t('delete', language)}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        ))}
                        {categories.length === 0 && (
                            <div className="p-8 text-center text-slate-400">
                                No categories found. Add one to get started.
                            </div>
                        )}
                    </div>
                    {error && editingCategory && (
                        <div className="p-3 bg-red-50 text-red-600 text-sm border-t border-red-100">
                            {error}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
