import React from 'react';
import { AppShell } from './components/layout/AppShell';
import { AnimatedBackground } from './components/ui/AnimatedBackground';
import { SplashLoader } from './components/ui/SplashLoader';
import { ToastContainer } from './components/ui/ToastContainer';
import { FinanceProvider } from './context/FinanceContext';
import { useFinance } from './context/useFinance';
import { AddExpensePage } from './pages/AddExpensePage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { BudgetPlannerPage } from './pages/BudgetPlannerPage';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { SavingsGoalsPage } from './pages/SavingsGoalsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionHistoryPage } from './pages/TransactionHistoryPage';

const AppRouter: React.FC = () => {
  const { activePage, isHydrating } = useFinance();

  if (isHydrating) {
    return <SplashLoader />;
  }

  const renderPage = () => {
    switch (activePage) {
      case 'landing':
        return <LandingPage />;
      case 'dashboard':
        return <DashboardPage />;
      case 'add-expense':
        return <AddExpensePage />;
      case 'history':
        return <TransactionHistoryPage />;
      case 'budget':
        return <BudgetPlannerPage />;
      case 'goals':
        return <SavingsGoalsPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <LandingPage />;
    }
  };

  return (
    <AppShell>
      <div className="transition-opacity duration-200">{renderPage()}</div>
    </AppShell>
  );
};

export function App() {
  return (
    <FinanceProvider>
      <AnimatedBackground />
      <AppRouter />
      <ToastContainer />
    </FinanceProvider>
  );
}

export default App;
