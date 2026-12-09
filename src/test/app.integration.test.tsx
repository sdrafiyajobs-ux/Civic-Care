import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/firebase', () => ({
  auth: { currentUser: null },
  db: {},
  googleProvider: {},
}));

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: vi.fn(),
  onAuthStateChanged: (_auth: unknown, cb: (user: null) => void) => {
    cb(null);
    return () => {};
  },
  reload: vi.fn(),
  sendEmailVerification: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(),
  updateProfile: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocFromServer: vi.fn().mockResolvedValue({ exists: () => false }),
  getDocs: vi.fn().mockResolvedValue({ docs: [] }),
  limit: vi.fn(),
  onSnapshot: vi.fn(() => () => {}),
  orderBy: vi.fn(),
  query: vi.fn(),
  serverTimestamp: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  where: vi.fn(),
  writeBatch: vi.fn(() => ({ set: vi.fn(), update: vi.fn(), commit: vi.fn() })),
}));

vi.mock('@vis.gl/react-google-maps', () => ({
  APIProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Map: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="mock-google-map">{children}</div>
  ),
  AdvancedMarker: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Pin: () => <span />,
  InfoWindow: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

import App from '../App';

describe('CIVIC CARE end-to-end UI workflows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('renders landing overview, skip link, and updates copy + document lang when switching languages', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText('Skip to main content')).toBeInTheDocument();
    expect(screen.getAllByText('CIVIC CARE').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Your City, Your Responsibility.').length).toBeGreaterThan(0);

    const langSelect = screen.getByLabelText('Language selector');
    await user.selectOptions(langSelect, 'te');
    expect(document.documentElement.lang).toBe('te');
    expect(screen.getAllByText('మీ నగరం, మీ బాధ్యత.').length).toBeGreaterThan(0);

    await user.selectOptions(langSelect, 'hi');
    expect(document.documentElement.lang).toBe('hi');
    expect(screen.getAllByText('आपका शहर, आपकी जिम्मेदारी।').length).toBeGreaterThan(0);
  });

  it('tracks a complaint by ID publicly and shows 6-stage timeline and not-found feedback', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Track ID' }));
    const trackInput = screen.getByPlaceholderText(/Enter Complaint ID/i);
    await user.clear(trackInput);
    await user.type(trackInput, 'CC-2026-1001');
    await user.click(screen.getByRole('button', { name: 'Track Status' }));

    expect(screen.getByText('Deep rain-filled pothole near Sector B bus stop curb')).toBeInTheDocument();
    expect(screen.getByText('Complaint Resolution Timeline')).toBeInTheDocument();
    expect(screen.getByText('Before — Reported Issue')).toBeInTheDocument();
    expect(screen.getByText('After — Municipal Resolution')).toBeInTheDocument();

    await user.clear(trackInput);
    await user.type(trackInput, 'CC-9999-UNKNOWN');
    await user.click(screen.getByRole('button', { name: 'Track Status' }));
    expect(screen.getByText(/No complaint found with that ID/i)).toBeInTheDocument();
  });

  it('supports Escape key dismissal on AuthModal, citizen issue reporting, and verified closure', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Open AuthModal and dismiss via Escape
    await user.click(screen.getAllByRole('button', { name: 'Citizen Login' })[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Launch Citizen Interactive Demo Sandbox
    await user.click(screen.getAllByRole('button', { name: 'Citizen Login' })[0]);
    await user.click(screen.getByRole('button', { name: /Citizen\s*Report & verify/i }));

    expect(screen.getByText(/Welcome, Ananya Sharma/i)).toBeInTheDocument();

    // Submit a new civic issue
    await user.click(screen.getByRole('tab', { name: /Report an Issue/i }));
    await user.type(
      screen.getByLabelText(/Street \/ Landmark Address/i),
      'MG Road Bus Shelter 2'
    );
    await user.type(
      screen.getByLabelText(/Short Issue Summary/i),
      'Overflowing waste bin near school gate'
    );
    await user.type(
      screen.getByLabelText(/Describe the problem/i),
      'Garbage bags have accumulated around the public bin since yesterday morning.'
    );
    await user.click(screen.getByRole('button', { name: 'Submit Civic Report' }));

    expect(screen.getByText('Civic Issue Submitted')).toBeInTheDocument();
    expect(screen.getByText(/^CC-\d{4}-\d{4}$/)).toBeInTheDocument();

    // Navigate back to My Reported Issues and verify closure on resolved complaint CC-2026-1002
    await user.click(screen.getByRole('tab', { name: /My Reported Issues/i }));
    await user.click(screen.getByRole('button', { name: 'Verify Resolution' }));
    expect(screen.getByText('Citizen Verification Required')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm Issue Resolved' }));

    await waitFor(() => {
      expect(screen.getAllByText(/Verified & Closed/i).length).toBeGreaterThan(0);
    });
  });

  it('enforces mandatory resolution proof in Municipal Staff Sandbox and supports date/status filtering', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getAllByRole('button', { name: 'Citizen Login' })[0]);
    await user.click(screen.getByRole('button', { name: /Municipal Staff\s*Dispatch & resolve/i }));

    await waitFor(() => {
      expect(screen.getByText('Municipal Operations & Dispatch')).toBeInTheDocument();
    });

    // Test date range filter (Last 24 hours leaves CC-2026-1004 & CC-2026-1005)
    await user.selectOptions(screen.getByLabelText('Filter by date range'), '24h');
    expect(screen.getByText('CC-2026-1004')).toBeInTheDocument();
    expect(screen.queryByText('CC-2026-1001')).not.toBeInTheDocument();

    // Open workbench on CC-2026-1004 and attempt to mark Resolved without proof
    const manageButtons = screen.getAllByRole('button', { name: 'Manage' });
    await user.click(manageButtons[0]);

    const statusSelect = screen.getByLabelText('Workbench status');
    await user.selectOptions(statusSelect, 'resolved');
    await user.click(screen.getByRole('button', { name: 'Save Progress Update' }));

    expect(
      screen.getByText(/Verified Closure Policy: Please upload an after-resolution photo/i)
    ).toBeInTheDocument();

    // Provide detailed proof description and save cleanly
    await user.type(
      screen.getByPlaceholderText(/Describe exact municipal work completed/i),
      'Replaced damaged rubber gasket inside supply valve chamber and confirmed zero leakage.'
    );
    await user.click(screen.getByRole('button', { name: 'Save Progress Update' }));

    await waitFor(() => {
      expect(
        screen.queryByText(/Verified Closure Policy: Please upload an after-resolution photo/i)
      ).not.toBeInTheDocument();
    });
  });

  it('displays full Admin Portal overview (solved issues + workers) and Main Admin approval controls', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Open Admin page via top navigation and launch Admin Demo Sandbox
    await user.click(screen.getByRole('button', { name: 'Admin' }));
    expect(screen.getByText('Administrator Portal Access')).toBeInTheDocument();
    expect(screen.queryByText('How Civic Issues Are Solved')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Explore Admin Demo Sandbox' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /How Civic Issues Are Solved/i })).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: /How Municipal Workers Are Working/i })).toBeInTheDocument();
    expect(screen.getAllByText('Main Admin').length).toBeGreaterThan(0);

    // Open Admin Approvals tab and approve pending applicant Priya Nair
    await user.click(screen.getByRole('tab', { name: /Admin Approvals/i }));
    expect(screen.getByText(/Priya Nair/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve Admin Access' }));

    await waitFor(() => {
      expect(screen.getByText(/No pending admin requests/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText('Approved').length).toBeGreaterThan(0);
  });

  it('blocks non-admin citizens from Admin Portal data and requires Main Admin permission', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Enter Citizen Demo Sandbox
    await user.click(screen.getAllByRole('button', { name: 'Citizen Login' })[0]);
    await user.click(screen.getByRole('button', { name: /Citizen\s*Report & verify/i }));

    // Attempt to open Admin portal as a citizen
    await user.click(screen.getByRole('button', { name: 'Admin' }));

    expect(screen.getByText('Request Administrator Approval')).toBeInTheDocument();
    expect(screen.queryByText('How Civic Issues Are Solved')).not.toBeInTheDocument();
    expect(screen.queryByText('How Municipal Workers Are Working')).not.toBeInTheDocument();

    // Submit an Admin approval request
    await user.type(
      screen.getByLabelText(/Why do you need Administrator access/i),
      'Appointed Ward 07 Civic Oversight Coordinator requiring audit visibility.'
    );
    await user.click(screen.getByRole('button', { name: 'Request Main Admin Approval' }));

    await waitFor(() => {
      expect(screen.getByText('Waiting for Main Admin Permission')).toBeInTheDocument();
    });
    expect(screen.queryByText('How Civic Issues Are Solved')).not.toBeInTheDocument();
  });
});
