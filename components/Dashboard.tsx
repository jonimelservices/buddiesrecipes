
import React from 'react';
import { Recipe, Ingredient, Language } from '../types';
import { TrendingUp, DollarSign, BookOpen, Layers, PieChart as PieChartIcon } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { t } from '../services/i18n';

interface DashboardProps {
    recipes: Recipe[];
    ingredients: Ingredient[];
    onNavigate: (view: string) => void;
    language: Language;
}

export default function Dashboard({ recipes, ingredients, onNavigate, language }: DashboardProps) {
    const totalRecipes = recipes.length;
    const totalIngredients = ingredients.length;
    const categories = new Set(recipes.map(r => r.category)).size;
    
    const totalRecipeCost = recipes.reduce((sum, recipe) => {
        return sum + recipe.ingredients.reduce((s, i) => s + (i.quantity * i.unitCost), 0);
    }, 0);
    
    const avgCost = totalRecipes > 0 ? totalRecipeCost / totalRecipes : 0;

    // Data for Pie Chart (Count by Category)
    const categoryCountData = recipes.reduce((acc, recipe) => {
        const existing = acc.find(item => item.name === recipe.category);
        if (existing) {
            existing.value++;
        } else {
            acc.push({ name: recipe.category, value: 1 });
        }
        return acc;
    }, [] as { name: string; value: number }[]);

    const COLORS = ['#0d9488', '#14b8a6', '#2dd4bf', '#5eead4', '#99f6e4', '#ccfbf1'];

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold text-slate-900">{t('dashOverview', language)}</h2>
                <p className="text-slate-500">{t('dashWelcome', language)}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard 
                    title={t('totalRecipes', language)} 
                    value={totalRecipes} 
                    icon={<BookOpen className="text-teal-600" size={24} />}
                    trend={t('trendWeek', language)}
                    onClick={() => onNavigate('recipes')}
                />
                <StatCard 
                    title={t('avgCost', language)} 
                    value={`$${avgCost.toFixed(2)}`} 
                    icon={<DollarSign className="text-teal-600" size={24} />}
                    trend={t('trendMonth', language)}
                />
                <StatCard 
                    title={t('ingredients', language)} 
                    value={totalIngredients} 
                    icon={<Layers className="text-teal-600" size={24} />}
                    onClick={() => onNavigate('ingredients')}
                />
                <StatCard 
                    title={t('categories', language)} 
                    value={categories} 
                    icon={<TrendingUp className="text-teal-600" size={24} />}
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <h3 className="text-lg font-semibold text-slate-800 mb-4">{t('recentRecipes', language)}</h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                    <th className="pb-3 pl-2">{t('name', language)}</th>
                                    <th className="pb-3">{t('category', language)}</th>
                                    <th className="pb-3 text-right pr-2">{t('unitCost', language)}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {recipes.slice(0, 5).map(recipe => {
                                    const cost = recipe.ingredients.reduce((sum, i) => sum + (i.quantity * i.unitCost), 0);
                                    return (
                                        <tr key={recipe.id} className="hover:bg-slate-50 transition-colors cursor-pointer" onClick={() => onNavigate('recipes')}>
                                            <td className="py-3 pl-2">
                                                <div className="font-medium text-slate-900">{recipe.name}</div>
                                                <div className="text-xs text-slate-500">{recipe.code}</div>
                                            </td>
                                            <td className="py-3">
                                                <span className="px-2 py-1 bg-teal-50 text-teal-700 text-xs rounded-full font-medium border border-teal-100">
                                                    {recipe.category}
                                                </span>
                                            </td>
                                            <td className="py-3 text-right pr-2 font-medium text-slate-700">
                                                ${cost.toFixed(2)}
                                            </td>
                                        </tr>
                                    );
                                })}
                                {recipes.length === 0 && (
                                    <tr>
                                        <td colSpan={3} className="py-8 text-center text-slate-400">
                                            {t('noRecipes', language)}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col">
                    <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                        <PieChartIcon size={20} className="text-teal-600" />
                        {t('recipeDist', language)}
                    </h3>
                    <div className="flex-1 min-h-[200px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={categoryCountData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={80}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {categoryCountData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                        {categoryCountData.slice(0, 6).map((entry, index) => (
                            <div key={entry.name} className="flex items-center gap-2 text-xs">
                                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                                <span className="text-slate-600 truncate" title={entry.name}>{entry.name}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

function StatCard({ title, value, icon, trend, onClick }: { title: string, value: string | number, icon: React.ReactNode, trend?: string, onClick?: () => void }) {
    return (
        <div 
            onClick={onClick}
            className={`bg-white p-6 rounded-xl shadow-sm border border-slate-200 transition-all duration-200 ${onClick ? 'cursor-pointer hover:shadow-md hover:border-teal-200' : ''}`}
        >
            <div className="flex justify-between items-start mb-4">
                <div>
                    <p className="text-sm font-medium text-slate-500">{title}</p>
                    <h3 className="text-2xl font-bold text-slate-900 mt-1">{value}</h3>
                </div>
                <div className="p-2 bg-teal-50 rounded-lg">
                    {icon}
                </div>
            </div>
            {trend && (
                <div className="flex items-center text-xs">
                    <span className={trend.includes('+') ? 'text-green-600 font-medium' : 'text-amber-600 font-medium'}>
                        {trend}
                    </span>
                </div>
            )}
        </div>
    );
}
