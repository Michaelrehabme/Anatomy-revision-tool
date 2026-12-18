import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MobileTabBar } from '../MobileTabBar';

/**
 * The bar once grew an extra tab for an admin. That was tight on a narrow
 * phone, and the admin entrance now lives on the Account screen
 * (Account/AdminSection). What these pin is that the bar is the same five
 * tabs (Games joined on 18 Dec 2026) for everyone, admin or not.
 */

const adminEntry = vi.fn<() => boolean>();
vi.mock('../../../hooks/useAdminEntry', () => ({ useAdminEntry: () => adminEntry() }));

function renderBar() {
  return render(
    <MemoryRouter>
      <MobileTabBar active="today" onNavigate={() => {}} />
    </MemoryRouter>,
  );
}

beforeEach(() => adminEntry.mockReset());

describe('MobileTabBar', () => {
  it('shows five tabs and no admin entry for a student', () => {
    adminEntry.mockReturnValue(false);
    renderBar();
    expect(screen.getAllByRole('button')).toHaveLength(5);
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
  });

  it('shows the same five tabs for an admin — the entrance is on Account', () => {
    adminEntry.mockReturnValue(true);
    renderBar();
    expect(screen.getAllByRole('button')).toHaveLength(5);
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
  });
});
