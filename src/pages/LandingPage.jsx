import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Sliders,
  TrendingDown,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatNumber } from '../utils/format';

export function LandingPage() {
  const { analytics } = useApp();
  const topProposal = analytics.redistributionProposals[0];

  const pillars = [
    {
      icon: TrendingDown,
      accent: 'text-rose-600 bg-rose-50',
      title: 'Predict Shortages Early',
      desc: 'Tracks weighted 7-day and 30-day consumption velocity across every facility with 21-day depletion curves to flag stockouts before shelves run dry.',
    },
    {
      icon: CalendarClock,
      accent: 'text-amber-600 bg-amber-50',
      title: 'Eliminate Expiry Wastage',
      desc: 'Surfaces expiring batches early via FEFO audits, locks expired stock out of transfers, and rescues near-expiry units by routing them to high-demand clinics.',
    },
    {
      icon: ArrowLeftRight,
      accent: 'text-teal-600 bg-teal-50',
      title: 'Redistribute Surplus First',
      desc: 'Matches surplus hospitals with imminent shortages using transit-time, cold-chain, and shelf-life validation with live-recalculating authorization.',
    },
    {
      icon: Sliders,
      accent: 'text-blue-600 bg-blue-50',
      title: 'Stress Simulation & Decision AI',
      desc: 'Model demand surges and supplier lead-time delays in real time and query a role-aware AI assistant grounded directly in live hospital inventory.',
    },
  ];

  return (
    <div className="mm-hero-bg min-h-screen text-slate-900">
      {/* Clean Header */}
      <header className="sticky top-0 z-40 border-b border-white/60 bg-white/70 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link to="/" aria-label="MedMesh Home">
            <BrandLogo />
          </Link>
          <span className="hidden text-xs font-medium text-slate-500 sm:inline">
            Regional Hospital Supply Intelligence
          </span>
        </div>
      </header>

      {/* Hero Section — Single Clear CTA */}
      <section className="mx-auto max-w-7xl px-5 pb-20 pt-16 sm:px-8 sm:pt-24">
        <div className="grid items-center gap-14 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-teal-50/80 px-3.5 py-1.5 text-xs font-semibold text-teal-800">
              <span className="h-2 w-2 rounded-full bg-teal-600" aria-hidden="true" />
              Healthcare Medicine Supply Intelligence
            </span>

            <h1 className="mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-navy-900 sm:text-5xl lg:text-[56px]">
              Prevent medicine shortages <span className="mm-gradient-text">before stock runs out.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              MedMesh connects pharmacy inventories across regional hospitals and clinics — predicting stockouts, rescuing near-expiry batches via FEFO, stress-testing disruptions, and orchestrating safe inter-facility transfers.
            </p>

            <div className="mt-8">
              <Link
                to="/login"
                className="mm-btn-primary inline-flex items-center gap-2.5 rounded-xl px-8 py-4 text-sm font-semibold text-white"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-600" aria-hidden="true" />
                21-day stockout &amp; safety floor radar
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-600" aria-hidden="true" />
                2–8°C cold-chain route compliance
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-600" aria-hidden="true" />
                FEFO expiry wastage prevention
              </span>
            </div>
          </div>

          {/* Live Network Preview Card */}
          <div className="lg:col-span-6">
            <div className="mm-card overflow-hidden bg-white p-7 shadow-elevated">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-sm font-bold text-navy-900">Regional Supply Network</p>
                  <p className="text-xs text-slate-500">
                    {analytics.kpis.totalFacilities} connected hospitals · {analytics.kpis.totalMedicinesTracked} essential medicines tracked
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Resilience {analytics.kpis.networkResilienceIndex}/100
                </span>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3.5">
                <div className="rounded-xl bg-[#F4F7FB] p-4">
                  <p className="text-xs font-medium text-slate-500">Usable Stock</p>
                  <p className="mt-1.5 text-2xl font-extrabold text-navy-900 tabular-nums">
                    {formatNumber(analytics.kpis.totalAvailableInventory)}
                  </p>
                </div>
                <div className="rounded-xl bg-rose-50/80 p-4">
                  <p className="text-xs font-medium text-rose-700">At Risk</p>
                  <p className="mt-1.5 text-2xl font-extrabold text-rose-700 tabular-nums">
                    {analytics.kpis.stockoutRiskCount}
                  </p>
                </div>
                <div className="rounded-xl bg-teal-50/80 p-4">
                  <p className="text-xs font-medium text-teal-800">Matches</p>
                  <p className="mt-1.5 text-2xl font-extrabold text-teal-700 tabular-nums">
                    {analytics.kpis.pendingRedistributions}
                  </p>
                </div>
              </div>

              {topProposal && (
                <div className="mt-5 rounded-xl border border-teal-200/80 bg-teal-50/40 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-teal-800">Priority Redistribution Match</span>
                    <span className="font-semibold text-rose-600">
                      {topProposal.destinationDaysRemaining}d left at {topProposal.destinationFacilityCode}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-navy-900">{topProposal.medicineName}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Transfer <strong className="text-navy-900">{topProposal.recommendedQty} {topProposal.unit}</strong> from{' '}
                    <strong className="text-navy-900">{topProposal.sourceFacilityCode}</strong> to{' '}
                    <strong className="text-navy-900">{topProposal.destinationFacilityCode}</strong> ({topProposal.estimatedDeliveryHours}h transit) to resolve shortage and rescue near-expiry stock.
                  </p>
                </div>
              )}

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                <span className="text-slate-500">Avoided procurement spend via internal transfers</span>
                <strong className="text-sm font-bold text-emerald-700 tabular-nums">
                  {formatCurrency(analytics.kpis.avoidedProcurementSpend)}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Core Pillars */}
      <section className="border-y border-slate-200/60 bg-white/80 py-20 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
              Built around the decisions that stop shortages
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Every workspace in MedMesh focuses on early visibility, expiry prevention, disruption readiness, and human-approved rebalancing.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {pillars.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="mm-card-interactive p-6">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${item.accent}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-navy-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white/70 py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-3">
            <BrandLogo />
            <span className="text-slate-300">|</span>
            <span>MedMesh Healthcare Medicine Supply Intelligence</span>
          </div>
          <span>South India Regional Hospital Network</span>
        </div>
      </footer>
    </div>
  );
}
