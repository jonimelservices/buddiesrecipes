
import React, { useState } from 'react';
import { Recipe, Language } from '../types';
import { Plus, Trash2, Edit2, X, Save, AlertCircle, Store } from 'lucide-react';
import { t } from '../services/i18n';

interface StoreManagerProps {
    stores: string[];
    recipes: Recipe[];
    onAdd: (store: string) => void;
    onUpdate: (oldName: string, newName: string) => void;
    onDelete: (store: string) => void;
    userRole: 'admin' | 'user';
    language: Language;
}

export default function StoreManager({ stores, recipes, onAdd, onUpdate, onDelete, userRole, language }: StoreManagerProps) {
    const [newStore, setNewStore] = useState('');
    const [editingStore, setEditingStore] = useState<string | null>(null);
    const [editValue, setEditValue] = useState('');
    const [error, setError] = useState('');

    const handleAdd = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = newStore.trim();
        if (!trimmed) return;
        
        if (stores.includes(trimmed)) {
            setError(t('storeExists', language));
            return;
        }

        onAdd(trimmed);
        setNewStore('');
        setError('');
    };

    const startEdit = (store: string) => {
        setEditingStore(store);
        setEditValue(store);
        setError('');
    };

    const handleUpdate = () => {
        const trimmed = editValue.trim();
        if (!trimmed) return;

        if (trimmed !== editingStore && stores.includes(trimmed)) {
            setError(t('storeExists', language));
            return;
        }

        if (editingStore) {
            onUpdate(editingStore, trimmed);
        }
        setEditingStore(null);
        setEditValue('');
        setError('');
    };

    const handleDelete = (store: string) => {
        const usageCount = recipes.filter(r => r.store === store).length;
        let confirmed = false;
        
        if (usageCount > 0) {
            confirmed = window.confirm(t('deleteStoreUsedConfirm', language));
        } else {
            confirmed = window.confirm(`${t('deleteStoreConfirm', language)} "${store}"?`);
        }
        
        if (confirmed) {
            onDelete(store);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold text-slate-900">{t('storeManagement', language)}</h2>
                <p className="text-slate-500 text-sm mt-1">{t('storeSubtitle', language)}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Add New */}
                {userRole === 'admin' && (
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
                        <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                            <Plus size={20} className="text-teal-600" /> {t('addStore', language)}
                        </h3>
                        <form onSubmit={handleAdd} className="space-y-4">
                            {error && !editingStore && (
                                <div className="text-sm text-red-600 flex items-center gap-2 bg-red-50 p-2 rounded">
                                    <AlertCircle size={14} /> {error}
                                </div>
                            )}
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">{t('storeName', language)}</label>
                                <input 
                                    type="text" 
                                    value={newStore}
                                    onChange={e => setNewStore(e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                    placeholder="e.g. Main Kitchen"
                                />
                            </div>
                            <button 
                                type="submit"
                                disabled={!newStore.trim()}
                                className="w-full bg-teal-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-teal-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {t('addStore', language)}
                            </button>
                        </form>
                    </div>
                )}

                {/* List */}
                <div className="md:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="p-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
                        <span className="font-medium text-slate-700">{t('existingStores', language)} ({stores.length})</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {stores.map(store => (
                            <div key={store} className="p-4 flex items-center justify-between hover:bg-slate-50 group">
                                {editingStore === store ? (
                                    <div className="flex-1 flex items-center gap-3 pr-4">
                                        <input 
                                            type="text" 
                                            value={editValue}
                                            onChange={e => setEditValue(e.target.value)}
                                            className="flex-1 px-3 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-teal-500 outline-none"
                                            autoFocus
                                        />
                                        <button onClick={handleUpdate} className="text-teal-600 hover:bg-teal-50 p-1 rounded">
                                            <Save size={18} />
                                        </button>
                                        <button onClick={() => setEditingStore(null)} className="text-slate-400 hover:bg-slate-100 p-1 rounded">
                                            <X size={18} />
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400">
                                                <Store size={16} />
                                            </div>
                                            <span className="font-medium text-slate-700">{store}</span>
                                            <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                                                {recipes.filter(r => r.store === store).length} recipes
                                            </span>
                                        </div>
                                        {userRole === 'admin' && (
                                            <div className="flex gap-2">
                                                <button 
                                                    onClick={() => startEdit(store)}
                                                    className="p-2 text-slate-400 hover:text-teal-600 hover:bg-slate-100 rounded-lg transition-colors"
                                                    title={t('edit', language)}
                                                >
                                                    <Edit2 size={16} />
                                                </button>
                                                <button 
                                                    onClick={() => handleDelete(store)}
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
                        {stores.length === 0 && (
                            <div className="p-8 text-center text-slate-400">
                                No stores found. Add one to get started.
                            </div>
                        )}
                    </div>
                    {error && editingStore && (
                        <div className="p-3 bg-red-50 text-red-600 text-sm border-t border-red-100">
                            {error}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}