import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  TrendingDown,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatNumber } from '../utils/format';

export function LandingPage() {
  const { analytics, user, loginAsDemoRole } = useApp();
  const navigate = useNavigate();

  const handleLaunchDemo = () => {
    loginAsDemoRole('USR-ADMIN');
    navigate('/app/dashboard');
  };

  const topProposal = analytics.redistributionProposals[0];

  const pillars = [
    {
      icon: TrendingDown,
      accent: 'text-rose-600 bg-rose-50',
      title: 'Predict Shortages Early',
      desc: 'Tracks 7-day and 30-day consumption velocity across every facility to flag stockouts 3, 7, and 14 days before shelves run dry.',
    },
    {
      icon: CalendarClock,
      accent: 'text-amber-600 bg-amber-50',
      title: 'Eliminate Expiry Wastage',
      desc: 'Surfaces expiring batches early, blocks expired stock from transfers, and rescues near-expiry units by routing them to high-demand clinics.',
    },
    {
      icon: ArrowLeftRight,
      accent: 'text-teal-600 bg-teal-50',
      title: 'Redistribute Surplus First',
      desc: 'Matches surplus facilities with imminent shortages using transit-time and shelf-life checks, with human-in-the-loop transfer approval.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F9FB] text-slate-900">
      {/* Minimal Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="MedMesh Home">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/app/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700"
              >
                <span>Open Workspace</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-navy-900"
                >
                  Sign In
                </Link>
                <button
                  type="button"
                  onClick={handleLaunchDemo}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700"
                >
                  <span>Launch Demo</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-teal-50/70 px-3 py-1 text-xs font-medium text-teal-800">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-600" aria-hidden="true" />
              Healthcare Medicine Supply Intelligence · Interactive Demo
            </span>

            <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight text-navy-900 sm:text-5xl">
              Prevent medicine shortages before stock runs out.
            </h1>

            <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-600">
              MedMesh connects pharmacy inventories across hospitals and clinics — predicting stockouts, flagging expiring batches, and recommending safe inter-facility transfers before emergency purchases are needed.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleLaunchDemo}
                className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-navy-800"
              >
                <span>Explore Live Demo</span>
                <ArrowRight className="h-4 w-4 text-teal-400" aria-hidden="true" />
              </button>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-navy-900 transition hover:bg-slate-50"
              >
                Choose Demo Role
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                Zero-config local engine
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                Simulated hospital network
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                Works offline
              </span>
            </div>
          </div>

          {/* Serene Live Demo Preview Card */}
          <div className="lg:col-span-6">
            <div className="mm-card overflow-hidden bg-white p-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs font-semibold text-navy-900">Live Network Snapshot</p>
                  <p className="text-[11px] text-slate-500">
                    {analytics.kpis.totalFacilities} facilities · {analytics.kpis.totalMedicinesTracked} medicines tracked
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Live Engine
                </span>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="rounded-lg bg-[#F7F9FB] p-3.5">
                  <p className="text-[11px] text-slate-500">Usable Stock</p>
                  <p className="mt-1 text-xl font-bold text-navy-900 tabular-nums">
                    {formatNumber(analytics.kpis.totalAvailableInventory)}
                  </p>
                </div>
                <div className="rounded-lg bg-rose-50/70 p-3.5">
                  <p className="text-[11px] text-rose-700">At Risk</p>
                  <p className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
                    {analytics.kpis.stockoutRiskCount}
                  </p>
                </div>
                <div className="rounded-lg bg-teal-50/70 p-3.5">
                  <p className="text-[11px] text-teal-800">Matches</p>
                  <p className="mt-1 text-xl font-bold text-teal-700 tabular-nums">
                    {analytics.kpis.pendingRedistributions}
                  </p>
                </div>
              </div>

              {topProposal && (
                <div className="mt-4 rounded-xl border border-teal-200/70 bg-teal-50/40 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-teal-800">Top Recommended Transfer</span>
                    <span className="font-medium text-rose-600">{topProposal.destinationDaysRemaining}d left at {topProposal.destinationFacilityCode}</span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-navy-900">{topProposal.medicineName}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Move <strong className="text-navy-900">{topProposal.recommendedQty} {topProposal.unit}</strong> from{' '}
                    <strong className="text-navy-900">{topProposal.sourceFacilityCode}</strong> to{' '}
                    <strong className="text-navy-900">{topProposal.destinationFacilityCode}</strong> ({topProposal.estimatedDeliveryHours}h transit) to resolve shortage and rescue near-expiry stock.
                  </p>
                </div>
              )}

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                <span className="text-slate-500">
                  Avoided spend via transfers:{' '}
                  <strong className="text-emerald-700 tabular-nums">
                    {formatCurrency(analytics.kpis.avoidedProcurementSpend)}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={handleLaunchDemo}
                  className="font-semibold text-teal-700 hover:text-teal-800"
                >
                  Inspect workspace →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Focused Core Pillars */}
      <section className="border-y border-slate-200/70 bg-white py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold tracking-tight text-navy-900">
              Built around the three decisions that stop shortages
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Every view in MedMesh is focused on visibility, prevention, and fast human-approved rebalancing.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {pillars.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="mm-card p-6">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${item.accent}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-navy-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Calm Dark Navy CTA Strip */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-[#0B192C] p-8 text-white sm:flex-row sm:items-center sm:p-10">
          <div>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              Try the live Medicine X redistribution workflow
            </h2>
            <p className="mt-2 max-w-lg text-sm text-slate-300">
              Approve a transfer from Facility B to Facility A and watch inventory, stockout runway, and expiry exposure recalculate instantly.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLaunchDemo}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-teal-500 px-5 py-3 text-sm font-semibold text-navy-950 transition hover:bg-teal-400"
          >
            <span>Open Demo Workspace</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-200/70 bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo />
            <span className="text-slate-300">|</span>
            <span>Demonstration system with simulated healthcare data · Local browser storage</span>
          </div>
          <Link to="/login" className="font-medium text-teal-700 hover:underline">
            Demo Sign In →
          </Link>
        </div>
      </footer>
    </div>
  );
}
