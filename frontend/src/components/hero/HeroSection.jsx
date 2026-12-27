import React, { useState } from 'react';
import { ArrowRight, AlertTriangle, CheckCircle2, ShieldAlert, Sparkles, Shield, Cpu, RefreshCw, Mail, MessageSquare, Link2 } from 'lucide-react';
import RotatingText from '../common/RotatingText';
import CurvedInput from '../common/CurvedInput';
import SpotlightCard from '../common/SpotlightCard';
import StarBorder from '../common/StarBorder';
import FullScanResults from '../scanner/FullScanResults';
import { scanUrl, predictUrl, scanEmail, scanMessage } from '../../services/api';

export const HeroSection = () => {
  const [targetUrl, setTargetUrl] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailSender, setEmailSender] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [smsText, setSmsText] = useState('');
  const [scanMode, setScanMode] = useState('full'); // 'full' | 'quick' | 'email' | 'message'
  const [loading, setLoading] = useState(false);
  const [verdict, setVerdict] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const sampleLegit = 'https://www.google.com/';
  const samplePhish = 'https://keraekken-loagginnusa.godaddysites.com/';

  const switchMode = (mode) => {
    setScanMode(mode);
    setVerdict(null);
    setErrorMsg(null);
  };

  const executeScan = async (urlOverride, forcedMode) => {
    const activeMode = forcedMode || scanMode;

    setLoading(true);
    setErrorMsg(null);
    setVerdict(null);

    try {
      let data;
      if (activeMode === 'email') {
        data = await scanEmail({
          subject: emailSubject,
          sender: emailSender,
          body: emailBody,
        });
      } else if (activeMode === 'message') {
        data = await scanMessage(smsText);
      } else {
        const finalUrl = (urlOverride !== undefined ? urlOverride : targetUrl).trim();
        if (!finalUrl) {
          setLoading(false);
          return;
        }
        data = activeMode === 'full' ? await scanUrl(finalUrl) : await predictUrl(finalUrl);
        setVerdict({
          ...data,
          targetUrl: finalUrl,
          mode: activeMode,
        });
        setLoading(false);
        return;
      }

      setVerdict({
        ...data,
        mode: activeMode,
      });
    } catch (err) {
      setErrorMsg(err.message || 'An unexpected error occurred during threat scanning.');
    } finally {
      setLoading(false);
    }
  };

  const handleSampleClick = (sample) => {
    setTargetUrl(sample);
    executeScan(sample);
  };

  const handleEmailSample = async (type) => {
    const sample = type === 'legit'
      ? {
          subject: 'Q4 Project Sync Tomorrow',
          sender: 'teammate@company.com',
          body: 'Hi team, please review the meeting agenda before our 10 AM sync tomorrow. Let me know if you have any updates.',
        }
      : {
          subject: 'URGENT: Your Account Has Been Suspended!',
          sender: 'security-alert@gmail.com',
          body: 'Dear customer, we detected unauthorized login attempts. Verify your identity immediately at http://secure-login-verify-bank.com/auth or your account will be closed in 24 hours.',
        };
    setEmailSubject(sample.subject);
    setEmailSender(sample.sender);
    setEmailBody(sample.body);
    setLoading(true);
    setErrorMsg(null);
    setVerdict(null);
    try {
      const data = await scanEmail(sample);
      setVerdict({ ...data, mode: 'email' });
    } catch (err) {
      setErrorMsg(err.message || 'Failed to scan email.');
    } finally {
      setLoading(false);
    }
  };

  const handleSmsSample = async (type) => {
    const sample = type === 'legit'
      ? 'Hey, are we still meeting for coffee at 5pm near the station?'
      : 'URGENT: Your SBI Bank KYC has expired today. Update immediately at http://sbi-kyc-verify24.in to avoid account block.';
    setSmsText(sample);
    setLoading(true);
    setErrorMsg(null);
    setVerdict(null);
    try {
      const data = await scanMessage(sample);
      setVerdict({ ...data, mode: 'message' });
    } catch (err) {
      setErrorMsg(err.message || 'Failed to scan message.');
    } finally {
      setLoading(false);
    }
  };

  const isPhishing =
    verdict?.prediction?.toLowerCase() === 'phishing' ||
    verdict?.label === 1 ||
    verdict?.verdict === 'DANGEROUS';

  return (
    <section id="scanner" className="relative z-10 pt-28 pb-16 px-4 max-w-4xl mx-auto text-center">
      
      {/* 1. Main Title with React Bits RotatingText */}
      <h1
        style={{ fontFamily: "'Kelly Slab', serif" }}
        className="font-kelly text-4xl sm:text-5xl md:text-[56px] text-[#F8FAFC] tracking-wide leading-[1.25] mb-4"
      >
        <span>
          <span className="bg-[#06B6D4] text-[#080C14] px-2.5 py-0.5 rounded-md shadow-[0_0_20px_rgba(6,182,212,0.35)] inline-block mr-2">
            Web
          </span>
          threat detection,
        </span>
        <br />
        <span className="inline-flex items-center justify-center gap-2.5 flex-wrap">
          <span>with</span>
          <RotatingText
            texts={['evidence.', 'proof.', 'confidence.']}
            effect="slide"
            direction="down"
            highlight={true}
            highlightColor="#06b6d4"
            staggerFrom="random"
            staggerDuration={0.05}
            splitLevelClassName="overflow-hidden pb-0.5 sm:pb-1 md:pb-1"
            rotationInterval={2500}
            splitBy="words"
            blur={8}
            mainClassName="inline-flex text-[#080C14] px-2.5 py-0.5 rounded-md shadow-[0_0_20px_rgba(6,182,212,0.35)]"
            elementLevelClassName="text-[#080C14]"
          />
        </span>
      </h1>

      {/* 2. Subtitle */}
      <p className="font-ui text-[#06B6D4] text-sm sm:text-[15px] max-w-2xl mx-auto mb-6 leading-relaxed">
        Inspect suspicious URLs with a 16-feature machine-learning classifier, cryptographic SSL/TLS verification, and HTTP security header audits.
      </p>

      {/* Scan Mode Switcher */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
        <button
          type="button"
          onClick={() => switchMode('full')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all flex items-center gap-1.5 border ${
            scanMode === 'full'
              ? 'bg-[#06B6D4]/20 text-[#06B6D4] border-[#06B6D4] shadow-[0_0_12px_rgba(6,182,212,0.25)]'
              : 'bg-[#0C1A2E]/60 text-[#94A3B8] border-[#1E3357] hover:text-[#F8FAFC]'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          <span>Full URL Trust Scan</span>
        </button>

        <button
          type="button"
          onClick={() => switchMode('quick')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all flex items-center gap-1.5 border ${
            scanMode === 'quick'
              ? 'bg-[#06B6D4]/20 text-[#06B6D4] border-[#06B6D4] shadow-[0_0_12px_rgba(6,182,212,0.25)]'
              : 'bg-[#0C1A2E]/60 text-[#94A3B8] border-[#1E3357] hover:text-[#F8FAFC]'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>Quick URL ML</span>
        </button>

        <button
          type="button"
          onClick={() => switchMode('email')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all flex items-center gap-1.5 border ${
            scanMode === 'email'
              ? 'bg-[#06B6D4]/20 text-[#06B6D4] border-[#06B6D4] shadow-[0_0_12px_rgba(6,182,212,0.25)]'
              : 'bg-[#0C1A2E]/60 text-[#94A3B8] border-[#1E3357] hover:text-[#F8FAFC]'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Email Scan</span>
        </button>

        <button
          type="button"
          onClick={() => switchMode('message')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all flex items-center gap-1.5 border ${
            scanMode === 'message'
              ? 'bg-[#06B6D4]/20 text-[#06B6D4] border-[#06B6D4] shadow-[0_0_12px_rgba(6,182,212,0.25)]'
              : 'bg-[#0C1A2E]/60 text-[#94A3B8] border-[#1E3357] hover:text-[#F8FAFC]'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Message / SMS Scan</span>
        </button>
      </div>

      {/* 3. Target Input Area (URL vs Email vs Message/SMS) */}
      {(scanMode === 'full' || scanMode === 'quick') && (
        <>
          <div className="text-left max-w-2xl mx-auto mb-4">
            <CurvedInput
              topLabel="Target URL"
              bottomLeftText="Enter a complete URL to request live analysis."
              bottomRightText="[Enter] to scan"
              placeholder="https://example.com/login"
              buttonText={loading ? "Analyzing…" : (scanMode === 'full' ? "Full Trust Scan" : "Scan ML Threat")}
              theme="dark"
              bend={-15}
              height={52}
              width="100%"
              type="url"
              value={targetUrl}
              onChange={val => setTargetUrl(val)}
              onSubmit={val => executeScan(val)}
              backgroundColor="rgba(6, 32, 44, 0.45)"
              borderColor="rgba(6, 182, 212, 0.35)"
              buttonColor="#06b6d4"
              buttonTextColor="#080C14"
              textColor="#F8FAFC"
              placeholderColor="#64748B"
              fontSize={14}
              cornerRadius={14}
              borderWidth={1.5}
              showIcon={true}
              icon={
                <g>
                  <rect x={-15} y={-10} width={30} height={20} rx={4} fill="#0F172A" stroke="#1E293B" strokeWidth={1} />
                  <text x={0} y={4} textAnchor="middle" fill="#38BDF8" fontSize={9} fontWeight={700} fontFamily="monospace">
                    URI
                  </text>
                </g>
              }
            />
          </div>

          {/* Quick-Test Interactive Sample Pills */}
          <div className="flex flex-wrap items-center justify-between text-xs font-mono max-w-2xl mx-auto mb-8 px-2 gap-2 text-[#8E9EB5]">
            <div className="flex items-center gap-2">
              <span className="font-medium text-[#8E9EB5]/80">Quick Test:</span>
              
              <StarBorder
                as="button"
                type="button"
                onClick={() => handleSampleClick(sampleLegit)}
                disabled={loading}
                color="#00E676"
                trailColor="#00E676"
                duration={5}
                stars={2}
                trailLength={0.3}
                thickness={1.5}
                radius={6}
                glow={0.5}
                theme="dark"
                backgroundColor="#0C1A2E"
                textColor="#00E676"
                borderColor="rgba(0, 230, 118, 0.3)"
                className="flex items-center gap-1.5 !px-2.5 !py-1 text-xs cursor-pointer"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#00E676]"></span>
                <span>Google (Legitimate)</span>
              </StarBorder>

              <StarBorder
                as="button"
                type="button"
                onClick={() => handleSampleClick(samplePhish)}
                disabled={loading}
                color="#FF3B3B"
                trailColor="#FF3B3B"
                duration={5}
                stars={2}
                trailLength={0.3}
                thickness={1.5}
                radius={6}
                glow={0.5}
                theme="dark"
                backgroundColor="#0C1A2E"
                textColor="#FF3B3B"
                borderColor="rgba(255, 59, 59, 0.3)"
                className="flex items-center gap-1.5 !px-2.5 !py-1 text-xs cursor-pointer"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF3B3B]"></span>
                <span>Phishing Sample</span>
              </StarBorder>
            </div>

            <span className="text-[11px] text-[#8E9EB5]/60">Real FastAPI unified backend</span>
          </div>
        </>
      )}

      {scanMode === 'email' && (
        <div className="max-w-2xl mx-auto mb-8 text-left space-y-3 bg-[#06111C]/80 border border-[#06B6D4]/30 rounded-2xl p-4 sm:p-5 shadow-xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono text-[#8E9EB5] mb-1">Email Subject (optional)</label>
              <input
                type="text"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                placeholder="e.g. Urgent: Verify your account"
                className="w-full bg-[#0A1525] border border-[#1E3357] rounded-lg px-3 py-2 text-xs font-mono text-[#F8FAFC] focus:outline-none focus:border-[#06B6D4]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono text-[#8E9EB5] mb-1">Sender Address (optional)</label>
              <input
                type="text"
                value={emailSender}
                onChange={(e) => setEmailSender(e.target.value)}
                placeholder="e.g. support@bank-alert.com"
                className="w-full bg-[#0A1525] border border-[#1E3357] rounded-lg px-3 py-2 text-xs font-mono text-[#F8FAFC] focus:outline-none focus:border-[#06B6D4]"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-mono text-[#8E9EB5] mb-1">Email Body</label>
            <textarea
              rows={4}
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              placeholder="Paste the full email content here..."
              className="w-full bg-[#0A1525] border border-[#1E3357] rounded-lg px-3 py-2 text-xs font-mono text-[#F8FAFC] focus:outline-none focus:border-[#06B6D4] resize-y"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-[#8E9EB5]/80">Quick Test:</span>
              <button
                type="button"
                onClick={() => handleEmailSample('legit')}
                disabled={loading}
                className="px-2.5 py-1 rounded bg-[#0C1A2E] border border-[#00E676]/30 text-[#00E676] hover:bg-[#00E676]/10"
              >
                Legit Email
              </button>
              <button
                type="button"
                onClick={() => handleEmailSample('phish')}
                disabled={loading}
                className="px-2.5 py-1 rounded bg-[#0C1A2E] border border-[#FF3B3B]/30 text-[#FF3B3B] hover:bg-[#FF3B3B]/10"
              >
                Phishing Email
              </button>
            </div>
            <button
              type="button"
              onClick={() => executeScan(undefined, 'email')}
              disabled={loading || !emailBody.trim()}
              className="px-4 py-2 rounded-lg bg-[#06B6D4] text-[#080C14] font-mono font-bold text-xs uppercase tracking-wider hover:bg-[#22D3EE] disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
            >
              <span>{loading ? 'Analyzing…' : 'Analyze Email'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {scanMode === 'message' && (
        <div className="max-w-2xl mx-auto mb-8 text-left space-y-3 bg-[#06111C]/80 border border-[#06B6D4]/30 rounded-2xl p-4 sm:p-5 shadow-xl">
          <div>
            <label className="block text-[11px] font-mono text-[#8E9EB5] mb-1">SMS / WhatsApp / Chat Message</label>
            <textarea
              rows={3}
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              placeholder="Paste the suspicious SMS or message text here..."
              className="w-full bg-[#0A1525] border border-[#1E3357] rounded-lg px-3 py-2 text-xs font-mono text-[#F8FAFC] focus:outline-none focus:border-[#06B6D4] resize-y"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-[#8E9EB5]/80">Quick Test:</span>
              <button
                type="button"
                onClick={() => handleSmsSample('legit')}
                disabled={loading}
                className="px-2.5 py-1 rounded bg-[#0C1A2E] border border-[#00E676]/30 text-[#00E676] hover:bg-[#00E676]/10"
              >
                Legit SMS
              </button>
              <button
                type="button"
                onClick={() => handleSmsSample('phish')}
                disabled={loading}
                className="px-2.5 py-1 rounded bg-[#0C1A2E] border border-[#FF3B3B]/30 text-[#FF3B3B] hover:bg-[#FF3B3B]/10"
              >
                Smishing SMS
              </button>
            </div>
            <button
              type="button"
              onClick={() => executeScan(undefined, 'message')}
              disabled={loading || !smsText.trim()}
              className="px-4 py-2 rounded-lg bg-[#06B6D4] text-[#080C14] font-mono font-bold text-xs uppercase tracking-wider hover:bg-[#22D3EE] disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
            >
              <span>{loading ? 'Analyzing…' : 'Analyze Message'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Loading Spinner Indicator */}
      {loading && (
        <div className="max-w-md mx-auto p-6 bg-[#06111C]/90 border border-[#06B6D4]/30 rounded-2xl shadow-xl flex flex-col items-center justify-center gap-3 animate-pulse">
          <div className="w-8 h-8 border-3 border-[#06B6D4] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-mono text-[#06B6D4] font-semibold">
            {scanMode === 'full'
              ? 'Executing Full Scan: ML Inference + SSL/TLS Inspection + Headers Audit…'
              : 'Extracting 16 Lexical Features & Running XGBoost Model…'}
          </p>
        </div>
      )}

      {/* Error Message */}
      {errorMsg && (
        <div className="max-w-2xl mx-auto bg-amber-950/30 border border-amber-900/60 rounded-xl p-4 text-xs text-amber-200/90 font-mono mb-8 text-left flex items-start gap-3 shadow-lg">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-amber-300">Scanner Notice</span>
            <p className="leading-relaxed">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* 4A. Full Digital Trust Results Card (URL Comprehensive) */}
      {verdict && !verdict.channel && verdict.trust_score !== undefined && (
        <FullScanResults
          scanData={verdict}
          onScanAgain={() => {
            setVerdict(null);
            setTargetUrl('');
          }}
        />
      )}

      {/* 4C. Email / Message Threat Results Card */}
      {verdict && (verdict.channel === 'email' || verdict.channel === 'message') && (
        <div className="max-w-2xl mx-auto text-left mb-8">
          <SpotlightCard
            shape="beam"
            beamColor={isPhishing ? "#EF4444" : "#06b6d4"}
            beamWidth={0.45}
            beamIntensity={0.45}
            spotlightColor={isPhishing ? "rgba(239, 68, 68, 0.25)" : "rgba(6, 182, 212, 0.25)"}
            borderColor={isPhishing ? "rgba(239, 68, 68, 0.4)" : "rgba(6, 182, 212, 0.4)"}
            borderRadius={16}
            className="p-6"
            style={{
              backgroundColor: 'rgba(6, 32, 44, 0.55)',
              backdropFilter: 'blur(16px)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-mono font-bold border ${
                  isPhishing
                    ? 'bg-red-500/15 text-red-400 border-red-500/40'
                    : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                }`}>
                  {verdict.verdict} ({verdict.channel === 'email' ? 'EMAIL' : 'SMS / MESSAGE'})
                </span>
                <span className="text-xs font-mono text-[#94A3B8]">
                  Risk: <strong className="text-[#F8FAFC]">{verdict.risk_level}</strong>
                </span>
              </div>
              <div className="text-right font-mono">
                <span className="text-2xl font-bold text-[#F8FAFC]">{verdict.trust_score}</span>
                <span className="text-xs text-[#94A3B8]"> / 100 Trust Score</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4 text-xs font-mono">
              <div className="bg-[#0A1525]/80 border border-[#1E3357] rounded-lg p-2.5">
                <div className="text-[#8E9EB5]">Classification</div>
                <div className={`font-bold mt-0.5 ${isPhishing ? 'text-red-400' : 'text-emerald-400'}`}>
                  {verdict.prediction}
                </div>
              </div>
              <div className="bg-[#0A1525]/80 border border-[#1E3357] rounded-lg p-2.5">
                <div className="text-[#8E9EB5]">Phishing Prob</div>
                <div className="font-bold text-[#F8FAFC] mt-0.5">
                  {(verdict.phishing_probability * 100).toFixed(1)}%
                </div>
              </div>
              <div className="bg-[#0A1525]/80 border border-[#1E3357] rounded-lg p-2.5">
                <div className="text-[#8E9EB5]">Latency</div>
                <div className="font-bold text-[#06B6D4] mt-0.5">{verdict.scan_time_ms} ms</div>
              </div>
            </div>

            {verdict.red_flags && verdict.red_flags.length > 0 && (
              <div className="mb-4">
                <div className="text-xs font-mono text-[#8E9EB5] mb-1.5 uppercase tracking-wider">Security Findings</div>
                <ul className="space-y-1 text-xs font-mono text-[#E2E8F0]">
                  {verdict.red_flags.map((flag, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className={isPhishing ? 'text-red-400' : 'text-emerald-400'}>•</span>
                      <span>{flag}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {verdict.embedded_urls && verdict.embedded_urls.length > 0 && (
              <div className="mb-4">
                <div className="text-xs font-mono text-[#8E9EB5] mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-[#06B6D4]" />
                  <span>Embedded URLs Scanned by XGBoost</span>
                </div>
                <div className="space-y-1.5">
                  {verdict.embedded_urls.map((u, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 bg-[#0A1525]/80 border border-[#1E3357] rounded-lg px-3 py-1.5 text-xs font-mono">
                      <span className="truncate text-[#CBD5E1]">{u.url}</span>
                      <span className={`shrink-0 font-bold ${
                        u.prediction?.toLowerCase() === 'phishing' ? 'text-red-400' : 'text-emerald-400'
                      }`}>
                        {u.prediction} ({(u.phishing_probability * 100).toFixed(0)}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setVerdict(null)}
              className="text-xs font-mono text-[#06B6D4] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Scan another {verdict.channel}</span>
            </button>
          </SpotlightCard>
        </div>
      )}

      {/* 4B. Quick ML-Only Inference Result Card */}
      {verdict && verdict.trust_score === undefined && (
        <SpotlightCard
          theme="dark"
          shape="beam"
          spotlightColor={isPhishing ? '#EF4444' : '#06b6d4'}
          intensity={0.45}
          spotlightSize={350}
          softness={0.6}
          borderGlow={0.6}
          className="max-w-2xl mx-auto mb-10 text-left transition-all duration-300"
          style={{
            backgroundColor: 'rgba(6, 32, 44, 0.40)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            padding: '1.5rem',
            borderRadius: '1.25rem',
          }}
        >
          {/* Header Row */}
          <div className={`flex items-center justify-between border-b ${isPhishing ? 'border-[#EF4444]/20' : 'border-[#06B6D4]/20'} pb-3.5 mb-3.5`}>
            <div className="flex items-center gap-2.5">
              {isPhishing ? (
                <ShieldAlert className="w-5 h-5 text-[#EF4444]" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-[#00E676]" />
              )}
              <span
                className={`px-2.5 py-0.5 rounded text-xs font-mono font-bold uppercase tracking-wider ${
                  isPhishing
                    ? 'bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30'
                    : 'bg-[#00E676]/15 text-[#00E676] border border-[#00E676]/30'
                }`}
              >
                {isPhishing ? 'CRITICAL THREAT — PHISHING' : 'VERIFIED LEGITIMATE'}
              </span>
            </div>

            <span className="text-xs font-mono text-[#06B6D4]">
              Confidence: <strong className="text-[#F8FAFC]">{Math.round((verdict.confidence || verdict.confidence_score || 0.99) * 100)}%</strong>
            </span>
          </div>

          {/* Inspected URL Box */}
          <div className={`text-xs font-mono text-[#94A3B8] truncate mb-3.5 bg-[#06111C]/80 px-3.5 py-2 rounded-lg border ${isPhishing ? 'border-[#EF4444]/25' : 'border-[#06B6D4]/25'} shadow-inner flex items-center`}>
            <span className="text-[#64748B] mr-2">Inspected:</span>
            <span className="text-[#F8FAFC] font-medium selection:bg-[#06B6D4]/30">{verdict.targetUrl}</span>
          </div>

          {/* Footer Metadata */}
          <div className="flex flex-wrap justify-between items-center text-xs font-ui gap-2 pt-0.5">
            <span className="text-[#94A3B8] font-mono text-[11px]">
              Latency: <span className="text-[#F8FAFC]">{verdict.clientLatency}</span> • 16 Engineered Features Parsed
            </span>
            <span className="text-[11px] font-mono text-[#06B6D4] border border-[#06B6D4]/30 px-2.5 py-1 rounded bg-[#06B6D4]/5 flex items-center gap-1.5">
              <span>XGBoost Champion Model</span>
            </span>
          </div>
        </SpotlightCard>
      )}

    </section>
  );
};

export default HeroSection;
