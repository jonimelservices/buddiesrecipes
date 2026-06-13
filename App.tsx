
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
    LayoutDashboard, 
    ChefHat, 
    Carrot, 
    Plus, 
    Search, 
    Settings, 
    FileSpreadsheet,
    TrendingUp,
    DollarSign,
    Menu,
    Tags,
    Languages,
    Store,
    Cloud,
    CloudOff,
    RefreshCw
} from 'lucide-react';
import { Recipe, Ingredient, User, Language } from './types';
import { getStoredData, saveStoredData, INITIAL_INGREDIENTS, INITIAL_RECIPES, INITIAL_CATEGORIES, INITIAL_STORES } from './services/storage';
import Dashboard from './components/Dashboard';
import RecipeList from './components/RecipeList';
import IngredientManager from './components/IngredientManager';
import RecipeForm from './components/RecipeForm';
import CategoryManager from './components/CategoryManager';
import StoreManager from './components/StoreManager';
import { t } from './services/i18n';

export default function App() {
    const [user, setUser] = useState<User>({ id: 'local_user', email: 'local@recipe.pro', role: 'admin' });
    const [authLoading, setAuthLoading] = useState(true);
    const [currentView, setCurrentView] = useState<'dashboard' | 'recipes' | 'ingredients' | 'categories' | 'stores' | 'add-recipe' | 'edit-recipe'>('dashboard');
    const [recipes, setRecipes] = useState<Recipe[]>([]);
    const [ingredients, setIngredients] = useState<Ingredient[]>([]);
    const [categories, setCategories] = useState<string[]>([]);
    const [stores, setStores] = useState<string[]>([]);
    const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
    const [isOffline, setIsOffline] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isSyncing, setIsSyncing] = useState(false);
    const [lastSynced, setLastSynced] = useState<Date | null>(null);
    const [language, setLanguage] = useState<Language>('en');
    
    // Use refs to avoid closure issues in subscriptions
    const dataRef = useRef({ recipes, ingredients, categories, stores });
    useEffect(() => {
        dataRef.current = { recipes, ingredients, categories, stores };
    }, [recipes, ingredients, categories, stores]);

    // Auth Listener
    useEffect(() => {
        const checkAuth = async () => {
            try {
                const response = await fetch('/api/auth/user');
                if (response.ok) {
                    const userData = await response.json();
                    if (userData) {
                        setUser({
                            id: userData.id,
                            email: userData.email,
                            name: userData.name,
                            picture: userData.picture,
                            role: 'admin'
                        });
                    }
                }
            } catch (error) {
                console.error('Auth check failed:', error);
            } finally {
                setAuthLoading(false);
            }
        };

        checkAuth();

        const handleOAuthMessage = async (event: MessageEvent) => {
            if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
                await checkAuth();
            }
        };

        window.addEventListener('message', handleOAuthMessage);
        return () => window.removeEventListener('message', handleOAuthMessage);
    }, []);

    const handleGoogleLogin = async () => {
        try {
            const response = await fetch('/api/auth/url');
            if (!response.ok) throw new Error('Failed to get auth URL');
            const { url } = await response.json();

            const width = 600;
            const height = 700;
            const left = window.screen.width / 2 - width / 2;
            const top = window.screen.height / 2 - height / 2;

            const authWindow = window.open(
                url,
                'google_oauth',
                `width=${width},height=${height},left=${left},top=${top}`
            );
        } catch (err: any) {
            console.error('Login error:', err);
        }
    };

    // Cloud Sync Functions (Google Drive)
    const syncToCloud = useCallback(async (data: any) => {
        if (!user || user.id === 'local_user' || user.role !== 'admin') return;
        
        setIsSyncing(true);
        try {
            const response = await fetch('/api/drive/data', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            
            if (!response.ok) throw new Error('Sync failed');
            setLastSynced(new Date());
            setIsOffline(false);
        } catch (e) {
            console.warn("Sync failed - Google Drive connection issue:", e);
            setIsOffline(true);
        } finally {
            setIsSyncing(false);
        }
    }, [user]);

    // Initialize App Data
    useEffect(() => {
        const initData = async () => {
            setIsLoading(true);
            
            // Load local data first for speed
            const localData = getStoredData();
            if (localData) {
                setRecipes(localData.recipes || []);
                setIngredients(localData.ingredients || []);
                setCategories(localData.categories || INITIAL_CATEGORIES);
                setStores(localData.stores || INITIAL_STORES);
            }

            if (!user || user.id === 'local_user') {
                if (!localData) {
                    setRecipes(INITIAL_RECIPES);
                    setIngredients(INITIAL_INGREDIENTS);
                    setCategories(INITIAL_CATEGORIES);
                    setStores(INITIAL_STORES);
                }
                setIsLoading(false);
                return;
            }

            // Attempt Google Drive Fetch
            try {
                const response = await fetch('/api/drive/data');
                if (response.ok) {
                    const serverData = await response.json();
                    if (serverData) {
                        setRecipes(serverData.recipes || []);
                        setIngredients(serverData.ingredients || []);
                        setCategories(serverData.categories || INITIAL_CATEGORIES);
                        setStores(serverData.stores || INITIAL_STORES);
                        setLastSynced(new Date());
                        setIsOffline(false);
                    } else if (!localData) {
                        // Initialize with defaults if no data anywhere
                        setRecipes(INITIAL_RECIPES);
                        setIngredients(INITIAL_INGREDIENTS);
                        setCategories(INITIAL_CATEGORIES);
                        setStores(INITIAL_STORES);
                    }
                }
            } catch (e) {
                console.warn("Failed to load from Google Drive", e);
                setIsOffline(true);
            } finally {
                setIsLoading(false);
            }
        };

        initData();
    }, [user]);

    // Push local changes to cloud (Debounced)
    useEffect(() => {
        if (!isLoading && user && user.role === 'admin') {
            const data = { recipes, ingredients, categories, stores };
            saveStoredData(data);
            
            const timeoutId = setTimeout(() => {
                syncToCloud(data);
            }, 3000); // 3 second debounce for Supabase
            return () => clearTimeout(timeoutId);
        }
    }, [recipes, ingredients, categories, stores, isLoading, user, syncToCloud]);

    const handleSaveRecipe = (recipe: Recipe) => {
        if (editingRecipe) {
            setRecipes(prev => prev.map(r => r.id === recipe.id ? { ...recipe, id: r.id } : r));
        } else {
            const newId = recipes.length > 0 ? Math.max(...recipes.map(r => r.id)) + 1 : 1;
            setRecipes(prev => [...prev, { ...recipe, id: newId }]);
        }
        setCurrentView('recipes');
        setEditingRecipe(null);
    };

    const handleDeleteRecipe = (id: number) => {
        if (window.confirm('Are you sure you want to delete this recipe?')) {
            setRecipes(prev => prev.filter(r => r.id !== id));
        }
    };

    const handleEditRecipe = (recipe: Recipe) => {
        setEditingRecipe(recipe);
        setCurrentView('edit-recipe');
    };

    const handleBulkAddRecipes = (newRecipes: Recipe[]) => {
        setRecipes(prev => {
            let currentMaxId = prev.length > 0 ? Math.max(...prev.map(r => r.id)) : 0;
            const recipesWithIds = newRecipes.map(r => {
                currentMaxId++;
                return { ...r, id: currentMaxId };
            });
            return [...prev, ...recipesWithIds];
        });
    };

    const handleAddCategory = (category: string) => {
        setCategories(prev => [...prev, category].sort());
    };

    const handleUpdateCategory = (oldName: string, newName: string) => {
        setCategories(prev => prev.map(c => c === oldName ? newName : c).sort());
        setRecipes(prev => prev.map(r => r.category === oldName ? { ...r, category: newName } : r));
    };

    const handleDeleteCategory = (category: string) => {
        setCategories(prev => prev.filter(c => c !== category));
        setRecipes(prev => prev.map(r => r.category === category ? { ...r, category: 'UNCATEGORIZED' } : r));
    };

    const handleAddStore = (store: string) => {
        setStores(prev => [...prev, store].sort());
    };

    const handleUpdateStore = (oldName: string, newName: string) => {
        setStores(prev => prev.map(s => s === oldName ? newName : s).sort());
        setRecipes(prev => prev.map(r => r.store === oldName ? { ...r, store: newName } : r));
    };

    const handleDeleteStore = (store: string) => {
        setStores(prev => prev.filter(s => s !== store));
        setRecipes(prev => prev.map(r => r.store === store ? { ...r, store: undefined } : r));
    };

    const toggleLanguage = () => {
        setLanguage(prev => prev === 'en' ? 'es' : 'en');
    };

    const handleLogout = async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        setUser({ id: 'local_user', email: 'local@recipe.pro', role: 'admin' });
    };

    if (authLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <RefreshCw size={32} className="animate-spin text-teal-600" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row print:bg-white">
            {/* Mobile Header */}
            <div className="md:hidden bg-white border-b border-slate-200 p-4 flex justify-between items-center no-print">
                <h1 className="text-xl font-bold text-teal-600 flex items-center gap-2">
                    <ChefHat className="w-6 h-6" /> Recipe Manager
                </h1>
                <div className="flex items-center gap-4">
                    <button onClick={() => {}} className="transition-transform active:scale-95 relative">
                        {isSyncing ? <RefreshCw size={18} className="text-teal-500 animate-spin" /> : (isOffline ? <CloudOff size={18} className="text-slate-300" /> : <Cloud size={18} className="text-teal-500" />)}
                    </button>
                    <button onClick={() => {}} className="p-2 text-slate-500">
                        <Menu className="w-6 h-6" />
                    </button>
                </div>
            </div>

            {/* Sidebar */}
            <aside className="hidden md:flex flex-col w-64 bg-white border-r border-slate-200 h-screen sticky top-0 no-print">
                <div className="p-6 border-b border-slate-100">
                    <h1 className="text-xl font-bold text-teal-600 flex items-center gap-2">
                        <ChefHat className="w-6 h-6" /> Recipe Manager
                    </h1>
                </div>

                <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
                    <NavButton active={currentView === 'dashboard'} onClick={() => setCurrentView('dashboard')} icon={<LayoutDashboard size={20} />} label={t('dashboard', language)} />
                    <NavButton active={currentView === 'recipes' || currentView === 'add-recipe' || currentView === 'edit-recipe'} onClick={() => setCurrentView('recipes')} icon={<ChefHat size={20} />} label={t('recipes', language)} />
                    <NavButton active={currentView === 'ingredients'} onClick={() => setCurrentView('ingredients')} icon={<Carrot size={20} />} label={t('ingredients', language)} />
                    <NavButton active={currentView === 'categories'} onClick={() => setCurrentView('categories')} icon={<Tags size={20} />} label={t('categories', language)} />
                    <NavButton active={currentView === 'stores'} onClick={() => setCurrentView('stores')} icon={<Store size={20} />} label={t('stores', language)} />
                </nav>

                {user.id !== 'local_user' ? (
                    <div className="p-4 border-t border-slate-200 space-y-3">
                        <div className="flex items-center gap-2 px-2 py-1">
                            {user.picture ? (
                                <img src={user.picture} alt="Avatar" className="w-8 h-8 rounded-full border border-teal-100" referrerPolicy="no-referrer" />
                            ) : (
                                <div className="w-[30px] h-[30px] rounded-full bg-teal-50 text-teal-600 flex items-center justify-center font-bold text-xs uppercase border border-teal-100 shrink-0">
                                    {user.name?.[0] || user.email?.[0] || 'U'}
                                </div>
                            )}
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-slate-700 truncate">{user.name || 'Connected'}</p>
                                <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
                            </div>
                        </div>
                        <div className="w-full px-3 py-1.5 flex items-center justify-between text-[11px] font-medium text-slate-400 bg-slate-50 border border-slate-100 rounded-lg">
                            <span className="flex items-center gap-1.5 min-w-0">
                                {isSyncing ? <RefreshCw size={11} className="animate-spin text-teal-500 shrink-0" /> : (isOffline ? <CloudOff size={11} className="shrink-0" /> : <Cloud size={11} className="text-teal-500 shrink-0" />)}
                                <span className="truncate">{isSyncing ? 'Syncing...' : (isOffline ? 'Offline' : 'Drive Sync Active')}</span>
                            </span>
                            {lastSynced && !isSyncing && <span className="opacity-60 text-[10px] shrink-0">{lastSynced.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
                        </div>
                        <button onClick={handleLogout} className="flex items-center gap-2 w-full px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-transparent">
                            <RefreshCw size={14} className="rotate-45 shrink-0" />
                            Disconnect Sync
                        </button>
                    </div>
                ) : (
                    <div className="p-4 border-t border-slate-200 space-y-3">
                        <div className="px-2 py-1">
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Cloud Storage</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Connect Google Drive to sync your recipes automatically.</p>
                        </div>
                        <button 
                            onClick={handleGoogleLogin}
                            className="flex items-center justify-center gap-2 w-full px-4 py-2.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold rounded-lg shadow-sm transition-all duration-200"
                        >
                            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                            </svg>
                            Connect Drive
                        </button>
                    </div>
                )}
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-auto h-[calc(100vh-64px)] md:h-screen p-4 md:p-8 print:overflow-visible print:h-auto print:p-0">
                {isLoading ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-6">
                        <div className="relative">
                            <div className="absolute inset-0 bg-teal-500/20 blur-xl rounded-full animate-pulse"></div>
                            <RefreshCw size={48} className="animate-spin text-teal-600 relative z-10" />
                        </div>
                        <div className="text-center">
                            <p className="text-lg font-bold text-slate-800">Synchronizing Devices</p>
                            <p className="text-sm text-slate-500 mt-1">Downloading latest kitchen updates...</p>
                        </div>
                    </div>
                ) : (
                    <>
                        {currentView === 'dashboard' && <Dashboard recipes={recipes} ingredients={ingredients} onNavigate={(view) => setCurrentView(view as any)} language={language} />}
                        {currentView === 'recipes' && <RecipeList recipes={recipes} ingredients={ingredients} categories={categories} onAddRecipe={() => { setEditingRecipe(null); setCurrentView('add-recipe'); }} onEditRecipe={handleEditRecipe} onDeleteRecipe={handleDeleteRecipe} onImportRecipes={handleBulkAddRecipes} userRole={user.role} language={language} />}
                        {(currentView === 'add-recipe' || currentView === 'edit-recipe') && <RecipeForm initialRecipe={editingRecipe} ingredients={ingredients} categories={categories} stores={stores} onSave={handleSaveRecipe} onCancel={() => { setEditingRecipe(null); setCurrentView('recipes'); }} existingRecipes={recipes} language={language} />}
                        {currentView === 'ingredients' && <IngredientManager ingredients={ingredients} setIngredients={setIngredients} recipes={recipes} userRole={user.role} language={language} />}
                        {currentView === 'categories' && <CategoryManager categories={categories} recipes={recipes} onAdd={handleAddCategory} onUpdate={handleUpdateCategory} onDelete={handleDeleteCategory} userRole={user.role} language={language} />}
                        {currentView === 'stores' && <StoreManager stores={stores} recipes={recipes} onAdd={handleAddStore} onUpdate={handleUpdateStore} onDelete={handleDeleteStore} userRole={user.role} language={language} />}
                    </>
                )}
            </main>
        </div>
    );
}

function NavButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
    return (
        <button
            onClick={onClick}
            className={`flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 ${
                active ? 'bg-teal-50 text-teal-700 shadow-sm ring-1 ring-teal-200' : 'text-slate-600 hover:bg-white hover:shadow-sm hover:text-slate-900'
            }`}
        >
            <span className={`${active ? 'text-teal-600' : 'text-slate-400'}`}>{icon}</span>
            {label}
        </button>
    );
}
