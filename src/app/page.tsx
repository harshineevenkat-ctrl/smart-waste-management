import React from 'react';
import Link from 'next/link';
import {
  Recycle,
  Cpu,
  Camera,
  Layers,
  ArrowRight,
  Activity,
  AlertCircle,
  FileCode,
  GraduationCap,
  SlidersHorizontal,
  MapPin,
  ShieldCheck,
  Sparkles,
  ChevronRight,
  Gauge,
  Bot,
} from 'lucide-react';
import DemoBanner from '@/components/common/DemoBanner';
import Hero3DWasteBin from '@/components/3d/Hero3DWasteBin';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F7FAF7] text-[#1C2B22] flex flex-col font-sans antialiased selection:bg-[#E5F1E7] selection:text-[#173D2B]">
      <DemoBanner />

      {/* Sticky Top Header with Organic Glass Blur */}
      <header className="sticky top-0 z-40 bg-[#FFFFFF]/85 backdrop-blur-md border-b border-[#DCE7DE] transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#E5F1E7] to-[#8FC49A]/30 text-[#173D2B] flex items-center justify-center border border-[#DCE7DE] shadow-2xs">
              <Recycle className="w-5 h-5 text-[#2F6B4F]" />
            </div>
            <div>
              <span className="font-semibold text-[#1C2B22] text-sm tracking-tight block leading-snug">
                AI-Based Agentic Smart Waste System
              </span>
              <span className="text-[11px] font-medium text-[#68766D] tracking-wide block">
                Identify &bull; Verify &bull; Learn &bull; Segregate
              </span>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-7 text-xs font-medium text-[#68766D]">
            <Link href="#the-problem" className="hover:text-[#2F6B4F] transition-colors">
              The Problem
            </Link>
            <Link href="#how-it-works" className="hover:text-[#2F6B4F] transition-colors">
              How It Works
            </Link>
            <Link href="#specifications" className="hover:text-[#2F6B4F] transition-colors">
              Hardware &amp; AI
            </Link>
            <Link href="#features" className="hover:text-[#2F6B4F] transition-colors">
              Key Features
            </Link>
            <Link href="#college-notice" className="hover:text-[#2F6B4F] transition-colors">
              Academic Notice
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-3.5 py-2 text-xs font-semibold text-[#2F6B4F] hover:text-[#173D2B] transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 rounded-xl bg-[#2F6B4F] hover:bg-[#173D2B] text-white text-xs font-semibold transition-all duration-300 shadow-sm hover:shadow-md flex items-center gap-1.5"
            >
              <span>Get Started</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section with Interactive 3D Visual & Mesh Gradient */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28 border-b border-[#DCE7DE] mesh-gradient-hero">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            
            {/* Left Content Column */}
            <div className="lg:col-span-7 space-y-6 text-left">
              {/* Climate-Tech Prototype Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#E5F1E7] text-[#173D2B] border border-[#8FC49A]/40 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-[#2F6B4F] animate-pulse" />
                <GraduationCap className="w-3.5 h-3.5 text-[#2F6B4F]" />
                <span className="font-semibold">IoT &amp; MobileNetV2 Active Learning Prototype</span>
              </div>

              {/* Headline using Instrument Serif */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-normal font-serif-heading text-[#173D2B] leading-[1.08] tracking-tight">
                Intelligent waste segregation for sustainable, zero-overflow cities.
              </h1>

              {/* Supporting Copy */}
              <p className="text-sm sm:text-base text-[#68766D] leading-relaxed max-w-xl font-normal">
                Autonomous camera vision with dual SG90 servo lids and ultrasonic fill-level telemetry.
                Eliminating sorting bottlenecks and routing municipal collection fleets in real time.
              </p>

              {/* Primary Call-to-Actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#173D2B] text-white text-xs sm:text-sm font-semibold transition-all duration-300 shadow-sm hover:shadow-lg hover:-translate-y-0.5"
                >
                  <span>Launch Live Scanner</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="#how-it-works"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-[#DCE7DE] bg-white/90 text-[#1C2B22] text-xs sm:text-sm font-semibold hover:bg-[#E5F1E7]/50 hover:border-[#8FC49A] transition-all duration-300"
                >
                  <span>Explore Workflow</span>
                  <ChevronRight className="w-4 h-4 text-[#68766D]" />
                </Link>
              </div>

              {/* Micro-Features Row */}
              <div className="grid grid-cols-3 gap-3 pt-6 border-t border-[#DCE7DE]/70">
                <div className="space-y-0.5">
                  <div className="text-xl sm:text-2xl font-bold font-mono text-[#173D2B]">70%+</div>
                  <div className="text-[11px] text-[#68766D] font-medium leading-tight">Safety Threshold</div>
                </div>
                <div className="space-y-0.5">
                  <div className="text-xl sm:text-2xl font-bold font-mono text-[#2F6B4F]">2 Compartments</div>
                  <div className="text-[11px] text-[#68766D] font-medium leading-tight">Organic &bull; Recyclable</div>
                </div>
                <div className="space-y-0.5">
                  <div className="text-xl sm:text-2xl font-bold font-mono text-[#173D2B]">Real-Time</div>
                  <div className="text-[11px] text-[#68766D] font-medium leading-tight">Ultrasonic Telemetry</div>
                </div>
              </div>
            </div>

            {/* Right Column: 3D Interactive Waste Bin Composition */}
            <div className="lg:col-span-5 flex items-center justify-center">
              <Hero3DWasteBin />
            </div>

          </div>

          {/* Hardware & Microcontroller Architecture Glance */}
          <div className="mt-14 p-6 sm:p-7 rounded-2xl bg-white border border-[#DCE7DE] shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#DCE7DE] gap-2 text-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-[#E5F1E7] text-[#2F6B4F] flex items-center justify-center">
                  <Cpu className="w-4 h-4" />
                </div>
                <span className="font-semibold text-[#173D2B]">
                  Arduino Uno Physical Architecture &amp; Command Interlocks
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#68766D] bg-[#F7FAF7] px-2.5 py-1 rounded-lg border border-[#DCE7DE]">
                USB Serial 9600 Baud &bull; Dual SG90 + HC-SR04
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-5 text-xs">
              <div className="p-4 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] card-premium">
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#2F6B4F]"></span>
                  <span className="font-semibold text-[#173D2B]">Organic Compartment</span>
                </div>
                <p className="text-[11px] text-[#68766D] leading-relaxed mb-3">
                  Biodegradable foods and compostable matter. Servo D5 opens lid; HC-SR04 on D8/D9 monitors depth.
                </p>
                <div className="text-[10px] font-mono text-[#2F6B4F] bg-[#E5F1E7] px-2.5 py-1 rounded-md inline-block font-semibold">
                  SERVO: D5 &bull; ECHO: D9
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] card-premium">
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3C6E82]"></span>
                  <span className="font-semibold text-[#173D2B]">Recyclable Compartment</span>
                </div>
                <p className="text-[11px] text-[#68766D] leading-relaxed mb-3">
                  Bottles, cartons, cans, and dry paper. Servo D6 opens lid; HC-SR04 on D10/D11 monitors fill.
                </p>
                <div className="text-[10px] font-mono text-[#3C6E82] bg-[#E8F2F6] px-2.5 py-1 rounded-md inline-block font-semibold">
                  SERVO: D6 &bull; ECHO: D11
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] card-premium">
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#C28424]"></span>
                  <span className="font-semibold text-[#173D2B]">Safety Command Guards</span>
                </div>
                <p className="text-[11px] text-[#68766D] leading-relaxed mb-3">
                  Confidence &lt; 70% or full bin (&ge; 80%) locks lids closed. Optical buzzer alarm via D12, D13, A0.
                </p>
                <div className="text-[10px] font-mono text-[#C28424] bg-[#FEF6E9] px-2.5 py-1 rounded-md inline-block font-semibold">
                  LEDS: D12/D13 &bull; BUZ: A0
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* 1. The Problem */}
      <section id="the-problem" className="py-20 bg-white border-b border-[#DCE7DE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div className="space-y-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#C34A4A] inline-block px-2.5 py-1 rounded-full bg-[#FDEEEE]">
                The Urban Challenge
              </span>
              <h2 className="text-3xl sm:text-4xl font-normal font-serif-heading text-[#173D2B] tracking-tight">
                Manual sorting fails and urban bins overflow unnoticed.
              </h2>
              <p className="text-xs sm:text-sm text-[#68766D] leading-relaxed">
                Rapid urbanization produces immense waste volumes, with up to 60% of recyclable material contaminated by improper household segregation. Municipal trucks currently follow static collection routes, wasting fuel on half-empty bins while critical hubs overflow.
              </p>
              <ul className="space-y-3 text-xs text-[#68766D] pt-2">
                <li className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-[#FDEEEE] text-[#C34A4A] flex items-center justify-center shrink-0 mt-0.5">
                    <AlertCircle className="w-3.5 h-3.5" />
                  </div>
                  <span>Cross-contamination between wet organic waste and dry recyclable plastics.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-[#FDEEEE] text-[#C34A4A] flex items-center justify-center shrink-0 mt-0.5">
                    <AlertCircle className="w-3.5 h-3.5" />
                  </div>
                  <span>Zero real-time awareness for municipal sanitation officers regarding bin fill levels.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-[#FDEEEE] text-[#C34A4A] flex items-center justify-center shrink-0 mt-0.5">
                    <AlertCircle className="w-3.5 h-3.5" />
                  </div>
                  <span>Delayed collections resulting in health hazards and public sanitation complaints.</span>
                </li>
              </ul>
            </div>

            <div className="p-8 rounded-2xl bg-[#F7FAF7] border border-[#DCE7DE] card-premium space-y-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#2F6B4F] inline-block px-2.5 py-1 rounded-full bg-[#E5F1E7]">
                The Engineering Solution
              </span>
              <h3 className="text-xl font-semibold text-[#173D2B]">
                Automated Segregation + IoT Telemetry
              </h3>
              <p className="text-xs text-[#68766D] leading-relaxed">
                Our prototype integrates edge vision with an Arduino Uno microcontroller and ultrasonic sensors. Segregation happens instantly at the disposal intake, while live telemetry streams directly to municipal officers.
              </p>
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="p-4 bg-white rounded-xl border border-[#DCE7DE]">
                  <span className="text-3xl font-bold font-mono text-[#2F6B4F]">95%+</span>
                  <p className="text-[11px] text-[#68766D] mt-1 font-medium">Target Segregation Accuracy</p>
                </div>
                <div className="p-4 bg-white rounded-xl border border-[#DCE7DE]">
                  <span className="text-3xl font-bold font-mono text-[#3C6E82]">Real-Time</span>
                  <p className="text-[11px] text-[#68766D] mt-1 font-medium">Ultrasonic Fill Monitoring</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. How the System Works */}
      <section id="how-it-works" className="py-20 bg-[#F7FAF7] border-b border-[#DCE7DE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2F6B4F] px-3 py-1 rounded-full bg-[#E5F1E7] inline-block">
              Workflow Pipeline
            </span>
            <h2 className="text-3xl sm:text-4xl font-normal font-serif-heading text-[#173D2B]">
              How the Smart System Operates
            </h2>
            <p className="text-xs sm:text-sm text-[#68766D]">
              From camera vision capture to automated servo bin opening and corporation dispatch.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="p-6 rounded-2xl bg-white border border-[#DCE7DE] card-premium flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-[#E5F1E7] text-[#2F6B4F] flex items-center justify-center font-bold text-xs mb-4">
                  01
                </div>
                <h4 className="font-semibold text-[#173D2B] text-sm mb-2 flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#2F6B4F]" />
                  Image Capture
                </h4>
                <p className="text-xs text-[#68766D] leading-relaxed">
                  Webcam or optical intake captures the waste item on the platform upon resident approach.
                </p>
              </div>
              <span className="text-[10px] font-mono text-[#8F9E94] mt-5 block uppercase tracking-wider">Stage 1: Optical Intake</span>
            </div>

            <div className="p-6 rounded-2xl bg-white border border-[#DCE7DE] card-premium flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-[#E8F2F6] text-[#3C6E82] flex items-center justify-center font-bold text-xs mb-4">
                  02
                </div>
                <h4 className="font-semibold text-[#173D2B] text-sm mb-2 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#3C6E82]" />
                  CNN Classification
                </h4>
                <p className="text-xs text-[#68766D] leading-relaxed">
                  Deep Learning model predicts waste class: ORGANIC or RECYCLABLE with confidence score.
                </p>
              </div>
              <span className="text-[10px] font-mono text-[#8F9E94] mt-5 block uppercase tracking-wider">Stage 2: AI Inference</span>
            </div>

            <div className="p-6 rounded-2xl bg-white border border-[#DCE7DE] card-premium flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-[#E5F1E7] text-[#2F6B4F] flex items-center justify-center font-bold text-xs mb-4">
                  03
                </div>
                <h4 className="font-semibold text-[#173D2B] text-sm mb-2 flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#2F6B4F]" />
                  Arduino Actuation
                </h4>
                <p className="text-xs text-[#68766D] leading-relaxed">
                  Arduino Uno actuates the corresponding SG90 servo motor (D5/D6) to open the correct bin lid.
                </p>
              </div>
              <span className="text-[10px] font-mono text-[#8F9E94] mt-5 block uppercase tracking-wider">Stage 3: Servo Actuation</span>
            </div>

            <div className="p-6 rounded-2xl bg-white border border-[#DCE7DE] card-premium flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-[#FEF6E9] text-[#C28424] flex items-center justify-center font-bold text-xs mb-4">
                  04
                </div>
                <h4 className="font-semibold text-[#173D2B] text-sm mb-2 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#C28424]" />
                  Telemetry &amp; Alerts
                </h4>
                <p className="text-xs text-[#68766D] leading-relaxed">
                  Dual HC-SR04 sensors measure depth. Fill exceeding 80% triggers alerts and dispatches collection tasks.
                </p>
              </div>
              <span className="text-[10px] font-mono text-[#8F9E94] mt-5 block uppercase tracking-wider">Stage 4: Fleet Telemetry</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Hardware & Software Specifications */}
      <section id="specifications" className="py-20 bg-white border-b border-[#DCE7DE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mb-12 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2F6B4F] px-3 py-1 rounded-full bg-[#E5F1E7] inline-block">
              Technical Specifications
            </span>
            <h2 className="text-3xl sm:text-4xl font-normal font-serif-heading text-[#173D2B]">
              Hardware &amp; Software Contract Overview
            </h2>
            <p className="text-xs text-[#68766D]">
              Verified electrical pin mappings and command protocol for the prototype build.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Hardware Pin Mapping */}
            <div className="border border-[#DCE7DE] rounded-2xl p-7 bg-[#F7FAF7] card-premium">
              <h3 className="font-semibold text-sm text-[#173D2B] flex items-center gap-2.5 mb-5">
                <Cpu className="w-4 h-4 text-[#2F6B4F]" />
                <span>Physical Microcontroller Pin Mapping</span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE]">
                  <span className="font-mono font-bold text-[#2F6B4F] block text-xs">D5</span>
                  <span className="text-[#68766D] text-[11px]">Organic Servo (SG90)</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE]">
                  <span className="font-mono font-bold text-[#3C6E82] block text-xs">D6</span>
                  <span className="text-[#68766D] text-[11px]">Recyclable Servo (SG90)</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE]">
                  <span className="font-mono font-bold text-[#173D2B] block text-xs">D8 / D9</span>
                  <span className="text-[#68766D] text-[11px]">Organic HC-SR04 (Trig/Echo)</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE]">
                  <span className="font-mono font-bold text-[#173D2B] block text-xs">D10 / D11</span>
                  <span className="text-[#68766D] text-[11px]">Recycle HC-SR04 (Trig/Echo)</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE]">
                  <span className="font-mono font-bold text-[#2F6B4F] block text-xs">D12 / D13</span>
                  <span className="text-[#68766D] text-[11px]">Green &amp; Red LEDs</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE]">
                  <span className="font-mono font-bold text-[#C34A4A] block text-xs">A0</span>
                  <span className="text-[#68766D] text-[11px]">Active Buzzer Alarm</span>
                </div>
              </div>
            </div>

            {/* Software Architecture */}
            <div className="border border-[#DCE7DE] rounded-2xl p-7 bg-[#F7FAF7] card-premium">
              <h3 className="font-semibold text-sm text-[#173D2B] flex items-center gap-2.5 mb-5">
                <FileCode className="w-4 h-4 text-[#3C6E82]" />
                <span>Software Stack &amp; Protocol</span>
              </h3>
              <div className="space-y-2.5 text-xs text-[#68766D]">
                <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE] flex justify-between items-center">
                  <span className="font-medium text-[#173D2B]">Web Framework</span>
                  <span className="font-mono text-[#2F6B4F] font-semibold">Next.js 16 + TypeScript</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE] flex justify-between items-center">
                  <span className="font-medium text-[#173D2B]">Database &amp; Auth</span>
                  <span className="font-mono text-[#3C6E82] font-semibold">Supabase Auth &amp; PostgreSQL RLS</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE] flex justify-between items-center">
                  <span className="font-medium text-[#173D2B]">Serial Command Protocol</span>
                  <span className="font-mono text-[#173D2B] font-semibold">ORGANIC | RECYCLABLE | MANUAL</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#DCE7DE] flex justify-between items-center">
                  <span className="font-medium text-[#173D2B]">Telemetry Protocol</span>
                  <span className="font-mono text-[#173D2B] font-semibold">BIN1:&lt;dist&gt;,BIN2:&lt;dist&gt;</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Key Features */}
      <section id="features" className="py-20 bg-[#F7FAF7] border-b border-[#DCE7DE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2F6B4F] px-3 py-1 rounded-full bg-[#E5F1E7] inline-block">
              Comprehensive Platform
            </span>
            <h2 className="text-3xl sm:text-4xl font-normal font-serif-heading text-[#173D2B]">
              Designed for Residents and City Operators
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-7 rounded-2xl bg-white border border-[#DCE7DE] card-premium">
              <div className="w-10 h-10 rounded-xl bg-[#E5F1E7] text-[#2F6B4F] flex items-center justify-center mb-5">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <h4 className="font-semibold text-sm text-[#173D2B] mb-2">
                Precision Hardware Diagnostics
              </h4>
              <p className="text-xs text-[#68766D] leading-relaxed">
                Dedicated calibration panel to configure empty/full bin depths, trigger individual servo tests, test LEDs/buzzers, and stream live command logs with strict confirmation dialogs.
              </p>
            </div>

            <div className="p-7 rounded-2xl bg-white border border-[#DCE7DE] card-premium">
              <div className="w-10 h-10 rounded-xl bg-[#E8F2F6] text-[#3C6E82] flex items-center justify-center mb-5">
                <MapPin className="w-5 h-5" />
              </div>
              <h4 className="font-semibold text-sm text-[#173D2B] mb-2">
                Smart Fleet Routing
              </h4>
              <p className="text-xs text-[#68766D] leading-relaxed">
                Nearest-neighbor collection routing algorithm prioritizes bins approaching maximum threshold (80%+), calculating optimal truck stop sequences to reduce fuel consumption.
              </p>
            </div>

            <div className="p-7 rounded-2xl bg-white border border-[#DCE7DE] card-premium">
              <div className="w-10 h-10 rounded-xl bg-[#E5F1E7] text-[#2F6B4F] flex items-center justify-center mb-5">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h4 className="font-semibold text-sm text-[#173D2B] mb-2">
                Safety Interlocks &amp; Active Learning
              </h4>
              <p className="text-xs text-[#68766D] leading-relaxed">
                Automated servos remain safely locked whenever AI prediction confidence is below 70%, the item is unknown, or the targeted bin is full, preventing overflows and jams.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Dashboard Preview Portals */}
      <section className="py-20 bg-white border-b border-[#DCE7DE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2F6B4F] px-3 py-1 rounded-full bg-[#E5F1E7] inline-block">
              Experience the Interface
            </span>
            <h2 className="text-3xl sm:text-4xl font-normal font-serif-heading text-[#173D2B]">
              Tailored Portals for Corporation &amp; Household
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="p-8 rounded-2xl bg-[#F7FAF7] border border-[#DCE7DE] card-premium space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#2F6B4F] bg-[#E5F1E7] px-3 py-1 rounded-full">
                  Municipal Corporation Portal
                </span>
                <span className="text-xs text-[#68766D]">Operations Hub</span>
              </div>
              <h3 className="font-semibold text-lg text-[#173D2B]">
                Fleet Capacity, Alerts &amp; Dispatch
              </h3>
              <p className="text-xs text-[#68766D] leading-relaxed">
                Real-time multi-bin telemetry, automated priority threshold alerts, dynamic pickup dispatch pipeline, and comprehensive hardware calibration suite.
              </p>
              <Link
                href="/corporation"
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#2F6B4F] hover:text-[#173D2B] transition-colors pt-2"
              >
                <span>Preview Corporation Hub</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="p-8 rounded-2xl bg-[#F7FAF7] border border-[#DCE7DE] card-premium space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#3C6E82] bg-[#E8F2F6] px-3 py-1 rounded-full">
                  Household Resident Portal
                </span>
                <span className="text-xs text-[#68766D]">Citizen Scanner</span>
              </div>
              <h3 className="font-semibold text-lg text-[#173D2B]">
                Instant AI Waste Scanner &amp; Active Learning
              </h3>
              <p className="text-xs text-[#68766D] leading-relaxed">
                Simple camera-based sorting recommendations, local community bin capacity indicators, personal disposal history, and waste segregation guidelines.
              </p>
              <Link
                href="/household"
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#3C6E82] hover:text-[#173D2B] transition-colors pt-2"
              >
                <span>Preview Household Scanner</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Academic Prototype Notice */}
      <section id="college-notice" className="py-14 bg-[#F7FAF7] border-b border-[#DCE7DE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="p-7 rounded-2xl bg-[#FEF6E9] border border-[#F6DEB5] flex flex-col sm:flex-row items-center justify-between gap-6 shadow-2xs">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-white text-[#C28424] flex items-center justify-center shrink-0 border border-[#F6DEB5]">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-semibold text-[#173D2B] text-sm">
                  Academic Prototype Notice &bull; College Final-Year Project
                </h4>
                <p className="text-xs text-[#68766D] mt-1 leading-relaxed max-w-2xl">
                  This project demonstrates a full-stack IoT and AI waste management ecosystem. The web client communicates with real hardware over serial COM ports or simulates telemetry seamlessly in Mock Mode. All safety interlocks are verified and active.
                </p>
              </div>
            </div>
            <Link
              href="/login"
              className="shrink-0 px-5 py-2.5 rounded-xl bg-[#2F6B4F] hover:bg-[#173D2B] text-white text-xs font-semibold transition-colors shadow-xs"
            >
              Sign In to Demo
            </Link>
          </div>
        </div>
      </section>

      {/* 7. Footer */}
      <footer className="mt-auto py-10 bg-white text-xs text-[#68766D] border-t border-[#DCE7DE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-[#E5F1E7] text-[#2F6B4F] flex items-center justify-center">
              <Recycle className="w-3.5 h-3.5" />
            </div>
            <span className="font-medium text-[#173D2B]">
              AI-Based Agentic Smart Waste Management System &bull; Academic Project Build
            </span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/login" className="hover:text-[#2F6B4F] transition-colors">Resident Login</Link>
            <Link href="/register" className="hover:text-[#2F6B4F] transition-colors">Register Account</Link>
            <Link href="/corporation" className="hover:text-[#2F6B4F] transition-colors">Corporation Portal</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
