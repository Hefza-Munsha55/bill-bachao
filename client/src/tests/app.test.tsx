import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AdminRoute, ProtectedRoute } from '../components/ProtectedRoute';
import { EmptyState, ErrorState } from '../components/StateViews';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { LoginPage } from '../pages/LoginPage';
import { calculateSolarSystem, calculateWapdaBill } from '../utils/solar';
import { readingFormSchema } from '../utils/validators';

function renderWithProviders(ui: React.ReactElement, initialEntries = ['/']) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Bill Bachao frontend tests', () => {
  it('shows client-side Zod validation errors on empty login submit', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 401, text: async () => '{"error":"Unauthorized"}' })
    );

    renderWithProviders(<LoginPage />, ['/login']);
    const submitBtn = await screen.findByRole('button', { name: /sign in/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('redirects unauthenticated users from ProtectedRoute to /login', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 401, text: async () => '{"error":"Unauthorized"}' })
    );

    renderWithProviders(
      <Routes>
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <div>Secret Dashboard</div>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<div>Login Screen</div>} />
      </Routes>,
      ['/dashboard']
    );

    await waitFor(() => {
      expect(screen.getByText('Login Screen')).toBeInTheDocument();
    });
    vi.unstubAllGlobals();
  });

  it('blocks non-admin user from AdminRoute with permission message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            user: {
              id: 2,
              name: 'Ali',
              email: 'ali@billbachao.pk',
              role: 'user',
              city: 'Gujranwala',
              phone: '',
              createdAt: '2026-01-01',
            },
          }),
      })
    );

    renderWithProviders(
      <Routes>
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <div>Admin Secrets</div>
            </AdminRoute>
          }
        />
      </Routes>,
      ['/admin']
    );

    expect(await screen.findByText(/admin access required/i)).toBeInTheDocument();
    expect(screen.queryByText('Admin Secrets')).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('toggles dark/light theme and persists choice in localStorage', () => {
    function ThemeToggleTester() {
      const { theme, toggleTheme } = useTheme();
      return (
        <button type="button" onClick={toggleTheme}>
          mode:{theme}
        </button>
      );
    }

    localStorage.clear();
    render(
      <ThemeProvider>
        <ThemeToggleTester />
      </ThemeProvider>
    );

    const btn = screen.getByRole('button');
    expect(btn).toHaveTextContent('mode:dark');
    fireEvent.click(btn);
    expect(btn).toHaveTextContent('mode:light');
    expect(localStorage.getItem('bb_theme')).toBe('light');
  });

  it('renders ErrorState retry action and EmptyState CTA correctly', () => {
    const onRetry = vi.fn();
    render(
      <>
        <ErrorState message="Network error" onRetry={onRetry} />
        <EmptyState title="Nothing here" description="Add your first item." action={<button>Add</button>} />
      </>
    );

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });

  it('validates meter reading form rejects current < previous', () => {
    const bad = readingFormSchema.safeParse({
      label: 'Home Meter',
      previousReading: 500,
      currentReading: 450,
      readingMonth: '2026-12',
    });
    expect(bad.success).toBe(false);

    const good = readingFormSchema.safeParse({
      label: 'Home Meter',
      previousReading: 500,
      currentReading: 950,
      readingMonth: '2026-12',
    });
    expect(good.success).toBe(true);
  });

  it('computes accurate WAPDA slab bill and solar sizing on client', () => {
    expect(calculateWapdaBill(600).billPkr).toBe(23500);
    const solar = calculateSolarSystem({
      unitsPerMonth: 600,
      plateWattage: 585,
      platePricePkr: 32000,
    });
    expect(solar.systemKw).toBe(5);
    expect(solar.platesCount).toBe(9);
    expect(solar.monthlySavingPkr).toBe(19975);
  });
});
