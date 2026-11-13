'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  Upload,
  Cpu,
  Layers,
  Sparkles,
  Video,
  VideoOff,
  CheckCircle,
  ShieldAlert,
  AlertTriangle,
  Clock,
  Check,
  ChevronDown,
  ChevronUp,
  X,
  Edit3,
  Send,
  MessageSquarePlus,
  CheckCircle2,
} from 'lucide-react';
import { PredictionScenario } from '@/lib/prediction-service';
import { HardwareCommandResponse } from '@/lib/hardware-service';
import { PageHeader } from '@/components/common/PageHeader';
import { isDemoMode } from '@/lib/supabase/client';
import { CorrectedClass } from '@/types';

interface FullPredictionResponse {
  predicted_class: string;
  raw_class?: string;
  confidence: number;
  recommended_bin: string | null;
  action: 'OPEN_ORGANIC_BIN' | 'OPEN_RECYCLABLE_BIN' | 'MANUAL_CHECK' | 'NO_ACTION';
  requires_manual_check: boolean;
  mode: 'mock' | 'real';
  model_version?: string;
  processing_time_ms?: number;
  message: string;
  user_id?: string;
  prediction_id?: string;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const FEEDBACK_CATEGORIES: { label: string; value: CorrectedClass; description: string }[] = [
  { label: 'Plastic Bottle', value: 'Bouteille_plastique', description: 'PET/HDPE bottles' },
  { label: 'Carton Packaging', value: 'Brique_en_carton', description: 'Tetra-packs & cartons' },
  { label: 'Metal Packaging / Can', value: 'Emballage_metallique', description: 'Aluminum cans & tins' },
  { label: 'Mixed Household Waste', value: 'Ordure_ménagère', description: 'Non-recyclable trash' },
  { label: 'Paper / Cardboard', value: 'Papier_Carton', description: 'Paper, boxes & card' },
  { label: 'Glass', value: 'Verre', description: 'Glass bottles & jars' },
  { label: 'Organic Waste', value: 'organic', description: 'Food scraps & compost' },
];

export default function CameraScannerPage() {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scenario, setScenario] = useState<PredictionScenario>('random');
  const [showTestControls, setShowTestControls] = useState(false);
  const [prediction, setPrediction] = useState<FullPredictionResponse | null>(null);
  const [hardwareLog, setHardwareLog] = useState<HardwareCommandResponse | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Active Learning Feedback States
  const [selectedCorrectedClass, setSelectedCorrectedClass] = useState<CorrectedClass | null>(null);
  const [feedbackNotes, setFeedbackNotes] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [feedbackSuccessMessage, setFeedbackSuccessMessage] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [showCorrectionFlow, setShowCorrectionFlow] = useState(false);

  // Webcam stream state
  const [webcamActive, setWebcamActive] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [webcamPermissionState, setWebcamPermissionState] = useState<'prompt' | 'granted' | 'denied'>('prompt');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startWebcam = async () => {
    setWebcamError(null);
    setValidationError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setWebcamActive(true);
      setWebcamPermissionState('granted');
    } catch (err: unknown) {
      setWebcamActive(false);
      const isDenied = err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
      if (isDenied) {
        setWebcamPermissionState('denied');
        setWebcamError('Webcam permission denied. Please allow camera access in browser settings or upload an image file.');
      } else {
        setWebcamPermissionState('prompt');
        setWebcamError('Webcam device not detected. You can upload an image file instead.');
      }
    }
  };

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setWebcamActive(false);
  };

  useEffect(() => {
    return () => {
      stopWebcam();
      if (imagePreview && imagePreview.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const compressCanvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> => {
    return new Promise((resolve) => {
      canvas.toBlob(
        (blob) => {
          resolve(blob || new Blob());
        },
        'image/jpeg',
        0.85
      );
    });
  };

  const captureSnapshot = async () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    const width = Math.min(videoRef.current.videoWidth || 640, 1024);
    const height = Math.min(videoRef.current.videoHeight || 480, 768);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, width, height);
      const blob = await compressCanvasToBlob(canvas);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

      setCapturedBlob(blob);
      setImagePreview(dataUrl);
      stopWebcam();
      setPrediction(null);
      setHardwareLog(null);
      setValidationError(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValidationError(null);
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];

      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        setValidationError(`Invalid file format "${file.type}". Allowed formats: JPEG, PNG, or WebP.`);
        return;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        setValidationError(`File size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds 5 MB limit.`);
        return;
      }

      setCapturedBlob(file);
      const objUrl = URL.createObjectURL(file);
      setImagePreview(objUrl);
      stopWebcam();
      setPrediction(null);
      setHardwareLog(null);
    }
  };

  const handlePredict = async () => {
    setIsScanning(true);
    setValidationError(null);
    try {
      let res: Response;

      if (capturedBlob) {
        const formData = new FormData();
        formData.append('image', capturedBlob, 'captured-item.jpg');
        res = await fetch(`/api/predict?scenario=${scenario}`, {
          method: 'POST',
          body: formData,
        });
      } else {
        res = await fetch('/api/predict', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scenario }),
        });
      }

      if (res.ok) {
        const predResult: FullPredictionResponse = await res.json();
        setPrediction(predResult);

        if (!predResult.requires_manual_check && predResult.action.startsWith('OPEN_')) {
          const isOrganic = predResult.action === 'OPEN_ORGANIC_BIN';
          setHardwareLog({
            command: isOrganic ? 'ORGANIC' : 'RECYCLABLE',
            servo: isOrganic ? 'SERVO_ORG' : 'SERVO_REC',
            status: 'opened',
            message: predResult.mode === 'mock'
              ? `Mock command simulated: ${isOrganic ? 'Organic' : 'Recyclable'} bin opened`
              : `Physical command dispatched: ${isOrganic ? 'Organic' : 'Recyclable'} bin lid opened`,
            timestamp: new Date().toISOString(),
            mode: predResult.mode === 'real' ? 'serial' : 'mock',
          });
        } else {
          setHardwareLog(null);
        }
      } else {
        const errJson = await res.json().catch(() => ({}));
        setValidationError(errJson.message || 'Prediction inference request failed');
      }
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Error executing prediction');
    } finally {
      setIsScanning(false);
    }
  };

  const handleReset = () => {
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
    setImagePreview(null);
    setCapturedBlob(null);
    setPrediction(null);
    setHardwareLog(null);
    setValidationError(null);
    setSelectedCorrectedClass(null);
    setFeedbackNotes('');
    setFeedbackSuccessMessage(null);
    setFeedbackError(null);
    setShowCorrectionFlow(false);
    stopWebcam();
  };

  const handleFeedbackSubmit = async () => {
    if (!selectedCorrectedClass) {
      setFeedbackError('Please select the correct category before submitting.');
      return;
    }

    setIsSubmittingFeedback(true);
    setFeedbackError(null);
    setFeedbackSuccessMessage(null);

    try {
      const res = await fetch('/api/model-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prediction_id: prediction?.prediction_id || null,
          image_url: imagePreview && !imagePreview.startsWith('blob:') ? imagePreview : null,
          raw_model_class: prediction?.raw_class || prediction?.predicted_class || null,
          model_confidence: prediction?.confidence ?? null,
          corrected_class: selectedCorrectedClass,
          notes: feedbackNotes.trim() || null,
          feedback_source: 'household_user',
        }),
      });

      if (res.ok) {
        setFeedbackSuccessMessage(
          'Thank you. Your feedback has been saved for review and may be used to improve a future model version.'
        );
        setShowCorrectionFlow(false);
      } else {
        const errJson = await res.json().catch(() => ({}));
        setFeedbackError(errJson.error || 'Failed to submit correction feedback.');
      }
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Network error submitting feedback.');
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const isDemo = isDemoMode();
  const isLowConfidence = prediction && (prediction.confidence < 0.70 || prediction.predicted_class === 'UNKNOWN');
  const isOrdureMenagere = prediction && (prediction.predicted_class === 'Ordure_ménagère' || prediction.raw_class === 'Ordure_ménagère');
  const isManualCheck = prediction && (isLowConfidence || isOrdureMenagere || prediction.requires_manual_check || prediction.action === 'MANUAL_CHECK' || prediction.action === 'NO_ACTION');
  const showFeedbackSection = prediction && (isManualCheck || showCorrectionFlow);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <PageHeader
        title="Waste Scanner"
        subtitle="Capture or upload an item to identify the recommended disposal bin using MobileNetV2 vision."
      />

      {/* Validation Message */}
      {validationError && (
        <div className="p-4 rounded-2xl bg-[#FDEEEE] border border-[#F6C6C6] text-[#C34A4A] text-xs flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="font-medium">{validationError}</span>
          </div>
          <button type="button" onClick={() => setValidationError(null)} className="p-1 hover:bg-[#F6C6C6]/40 rounded-lg">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* EXPANDABLE TESTING CONTROLS (Demo Mode Only) */}
      {isDemo && (
        <div className="rounded-2xl border border-[#DCE7DE] bg-white overflow-hidden shadow-2xs card-premium">
          <button
            type="button"
            onClick={() => setShowTestControls(!showTestControls)}
            className="w-full p-4 flex items-center justify-between text-xs font-semibold text-[#68766D] hover:text-[#173D2B] hover:bg-[#F7FAF7] transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Cpu className="w-4 h-4 text-[#2F6B4F]" />
              <span>Testing Controls &bull; Mock Classifier Simulation Scenarios</span>
            </div>
            {showTestControls ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showTestControls && (
            <div className="p-4 pt-0 border-t border-[#DCE7DE] bg-[#F7FAF7] text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3">
                <span className="text-[#68766D]">Force Specific Test Scenario:</span>
                <select
                  aria-label="Simulation scenario"
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value as PredictionScenario)}
                  className="px-3 py-1.5 rounded-xl border border-[#DCE7DE] bg-white text-[#1C2B22] text-xs focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
                >
                  <option value="random">Random Distribution (45% Org, 40% Rec, 15% Edge)</option>
                  <option value="organic">High-Confidence Organic (Apple Core / Peel)</option>
                  <option value="recyclable">High-Confidence Recyclable (Clean Plastic Bottle)</option>
                  <option value="low_confidence">Low Confidence (&lt; 70% threshold safeguard)</option>
                  <option value="unknown">Unknown Object (Non-standard Waste)</option>
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {/* FOCUSED TWO-COLUMN SCANNER INTERFACE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT COLUMN: Camera Preview / Upload Dropzone */}
        <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-2xs space-y-4 flex flex-col justify-between card-premium">
          <div>
            <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE7DE] mb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-[#173D2B] flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-[#2F6B4F]" />
                  Optical Intake
                </span>
                {webcamPermissionState === 'granted' && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E5F1E7] text-[#2F6B4F] border border-[#8FC49A]/40">
                    Live Camera
                  </span>
                )}
                {webcamPermissionState === 'denied' && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FDEEEE] text-[#C34A4A] border border-[#F6C6C6]">
                    Camera Denied
                  </span>
                )}
              </div>
              <span className="text-[11px] font-medium text-[#8F9E94]">
                {webcamActive ? 'Streaming Active' : imagePreview ? 'Image Loaded' : 'Awaiting Input'}
              </span>
            </div>

            {/* Viewport Frame */}
            <div className="relative aspect-4/3 rounded-xl bg-[#102C20]/5 overflow-hidden border border-[#DCE7DE] flex items-center justify-center">
              {/* Corner Reticle Markers for High-Tech Optical Feel */}
              <div className="absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-[#2F6B4F] pointer-events-none z-10 opacity-70" />
              <div className="absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-[#2F6B4F] pointer-events-none z-10 opacity-70" />
              <div className="absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-[#2F6B4F] pointer-events-none z-10 opacity-70" />
              <div className="absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-[#2F6B4F] pointer-events-none z-10 opacity-70" />

              {/* Live Webcam Stream */}
              {webcamActive && (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              )}

              {/* Captured / Uploaded Image Preview */}
              {!webcamActive && imagePreview && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={imagePreview}
                  alt="Waste item preview"
                  className="w-full h-full object-contain bg-white"
                />
              )}

              {/* Empty Viewport Placeholder */}
              {!webcamActive && !imagePreview && (
                <div className="text-center p-6 space-y-2.5 text-[#68766D]">
                  <div className="w-13 h-13 rounded-2xl bg-[#E5F1E7] text-[#2F6B4F] flex items-center justify-center mx-auto mb-2 border border-[#8FC49A]/40 shadow-2xs">
                    <Camera className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-semibold text-[#173D2B]">Optical Viewport Ready</p>
                  <p className="text-[11px] text-[#8F9E94] max-w-xs mx-auto leading-relaxed">
                    Click Start Camera or upload an image file (JPEG, PNG, WebP &le; 5 MB) for classification.
                  </p>
                </div>
              )}

              {/* Webcam Permission Error */}
              {webcamError && !webcamActive && (
                <div className="absolute inset-0 bg-white/95 p-6 flex flex-col items-center justify-center text-center text-xs text-[#C34A4A] space-y-2 z-10">
                  <VideoOff className="w-8 h-8 text-[#C34A4A]" />
                  <p className="font-semibold max-w-xs">{webcamError}</p>
                </div>
              )}

              {/* Animated Scanning Beam & Overlay */}
              {isScanning && (
                <div className="absolute inset-0 bg-white/75 backdrop-blur-2xs flex flex-col items-center justify-center space-y-2.5 z-20">
                  <div className="w-full absolute h-1 bg-gradient-to-r from-transparent via-[#2F6B4F] to-transparent animate-scan-beam" />
                  <div className="w-9 h-9 border-3 border-[#2F6B4F] border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs font-semibold text-[#173D2B]">MobileNetV2 Inference Running...</span>
                </div>
              )}
            </div>
          </div>

          {/* Controls Bar */}
          <div className="pt-3.5 border-t border-[#DCE7DE] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              {!webcamActive ? (
                <button
                  type="button"
                  onClick={startWebcam}
                  className="px-3.5 py-2 rounded-xl border border-[#DCE7DE] bg-white hover:bg-[#E5F1E7]/50 text-[#173D2B] text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                >
                  <Video className="w-3.5 h-3.5 text-[#2F6B4F]" />
                  <span>Start Camera</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={captureSnapshot}
                    className="px-3.5 py-2 rounded-xl bg-[#2F6B4F] hover:bg-[#173D2B] text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Capture Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopWebcam}
                    className="p-2 rounded-xl border border-[#DCE7DE] text-[#68766D] hover:bg-[#F0F5F1]"
                    title="Stop Camera"
                  >
                    <VideoOff className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              {/* Upload Input */}
              <label className="px-3.5 py-2 rounded-xl border border-[#DCE7DE] bg-white hover:bg-[#E5F1E7]/50 text-[#173D2B] text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors">
                <Upload className="w-3.5 h-3.5 text-[#68766D]" />
                <span>Upload File</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>
            </div>

            <div className="flex items-center gap-2">
              {(imagePreview || capturedBlob) && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3 py-2 rounded-xl border border-[#DCE7DE] text-[#68766D] hover:bg-[#F0F5F1] text-xs font-semibold transition-colors"
                >
                  Clear
                </button>
              )}

              <button
                type="button"
                onClick={handlePredict}
                disabled={isScanning}
                className="px-4 py-2 rounded-xl bg-[#2F6B4F] hover:bg-[#173D2B] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs disabled:opacity-50 transition-all hover:shadow-md"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isScanning ? 'Classifying...' : 'Classify Waste'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Prediction Result Card */}
        <div className="space-y-5">
          {/* Main Outcome Card */}
          <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5.5 shadow-2xs space-y-4 card-premium">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE7DE]">
              <span className="text-xs font-semibold text-[#173D2B] flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#2F6B4F]" />
                Classification Outcome
              </span>
              {prediction && (
                <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full border border-[#DCE7DE] bg-[#F7FAF7] text-[#68766D] uppercase">
                  {prediction.mode === 'real' ? 'Real MobileNetV2' : 'Mock Simulation'}
                </span>
              )}
            </div>

            {prediction ? (
              <div className="space-y-4">
                {/* Result Pill & Score */}
                <div className="flex items-center justify-between p-4.5 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE]">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F9E94] block mb-0.5">
                      Predicted Category
                    </span>
                    <span
                      className={`text-xl font-bold tracking-tight ${
                        prediction.predicted_class === 'ORGANIC' || prediction.predicted_class === 'organic'
                          ? 'text-[#2F6B4F]'
                          : prediction.predicted_class === 'Ordure_ménagère'
                          ? 'text-[#C28424]'
                          : 'text-[#3C6E82]'
                      }`}
                    >
                      {prediction.raw_class || prediction.predicted_class}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F9E94] block mb-0.5">
                      Confidence
                    </span>
                    <span className="text-2xl font-bold font-mono text-[#173D2B]">
                      {(prediction.confidence * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* Model Metadata */}
                <div className="grid grid-cols-2 gap-2 text-xs text-[#68766D] bg-[#F7FAF7] p-3 rounded-xl border border-[#DCE7DE]">
                  <div className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#8F9E94]" />
                    <span>Model: <strong className="text-[#173D2B] font-mono text-[11px]">{prediction.model_version || 'MobileNetV2'}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#8F9E94]" />
                    <span>Inference: <strong className="text-[#173D2B]">{prediction.processing_time_ms || 118} ms</strong></span>
                  </div>
                </div>

                {/* High vs Low Confidence Outcome Panels */}
                {isManualCheck ? (
                  /* Amber Panel for Low Confidence / Mixed Waste */
                  <div className="p-4 rounded-xl bg-[#FEF6E9] border border-[#F6DEB5] text-[#8F5F11] text-xs space-y-1.5">
                    <div className="flex items-center gap-2 font-semibold text-[#C28424]">
                      <ShieldAlert className="w-4 h-4 shrink-0 text-[#C28424]" />
                      <span>Manual Verification Required</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      {prediction.predicted_class === 'Ordure_ménagère'
                        ? 'Ordure ménagère is mixed household waste. For safety, physical servos remain closed.'
                        : prediction.confidence < 0.70
                        ? 'Confidence is below the 70% threshold. For safety, no bin lid was opened to prevent cross-contamination.'
                        : 'Manual inspection required before sorting.'}
                    </p>
                    <div className="text-[11px] font-semibold pt-1 border-t border-[#F6DEB5]/60 text-[#8F5F11]">
                      Status: Manual verification active &bull; Servos locked
                    </div>
                  </div>
                ) : (
                  /* Soft Green Success Panel for High Confidence */
                  <div className="space-y-3">
                    <div className="p-4 rounded-xl bg-[#E5F1E7] border border-[#8FC49A]/50 text-[#173D2B] text-xs space-y-1.5">
                      <div className="flex items-center gap-2 font-semibold text-[#2F6B4F]">
                        <CheckCircle className="w-4 h-4 shrink-0 text-[#2F6B4F]" />
                        <span>
                          {prediction.action === 'OPEN_ORGANIC_BIN'
                            ? 'Organic Bin Selected'
                            : 'Recyclable Bin Selected'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#68766D] leading-relaxed">
                        Target container:{' '}
                        <strong className="text-[#173D2B]">
                          {prediction.recommended_bin === 'bin-001-organic'
                            ? 'Organic Waste Bin (D5 Servo)'
                            : 'Recyclable Waste Bin (D6 Servo)'}
                        </strong>
                      </p>
                    </div>

                    {/* Secondary Action: "Prediction is incorrect" for High Confidence Cases */}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-[#8F9E94]">Is this classification incorrect?</span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowCorrectionFlow(!showCorrectionFlow);
                          setFeedbackSuccessMessage(null);
                          setFeedbackError(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#68766D] hover:text-[#173D2B] hover:bg-[#E5F1E7]/50 border border-[#DCE7DE] transition-colors shadow-2xs"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#2F6B4F]" />
                        <span>{showCorrectionFlow ? 'Cancel Correction' : 'Prediction is incorrect'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* HUMAN-IN-THE-LOOP ACTIVE LEARNING FEEDBACK SECTION */}
                {showFeedbackSection && (
                  <div className="pt-3 border-t border-[#DCE7DE] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#173D2B] flex items-center gap-1.5">
                        <MessageSquarePlus className="w-4 h-4 text-[#2F6B4F]" />
                        Human-in-the-Loop Active Learning
                      </span>
                      <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E5F1E7] text-[#2F6B4F] border border-[#8FC49A]/40">
                        Feedback Review
                      </span>
                    </div>

                    {/* Clear Status Notice */}
                    <div className="p-3.5 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] text-xs space-y-1">
                      <div className="flex items-center gap-1.5 text-[#C28424] font-semibold text-[11px]">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>{isManualCheck ? 'No bin lid was opened.' : 'Initial physical action completed.'}</span>
                      </div>
                      <p className="text-[11px] text-[#68766D] leading-relaxed">
                        {isOrdureMenagere
                          ? 'Reason: Ordure ménagère is mixed household waste and requires manual segregation.'
                          : prediction.confidence < 0.70
                          ? `Reason: Confidence (${(prediction.confidence * 100).toFixed(1)}%) is below the 70% safety threshold.`
                          : prediction.predicted_class === 'UNKNOWN'
                          ? 'Reason: Object could not be identified by neural network.'
                          : 'Reason: User indicated the AI classification was incorrect.'}
                      </p>
                    </div>

                    {/* Submission Success Message */}
                    {feedbackSuccessMessage ? (
                      <div className="p-3.5 rounded-xl bg-[#E5F1E7] border border-[#8FC49A]/50 text-xs text-[#173D2B] space-y-1.5">
                        <div className="flex items-center gap-1.5 font-semibold text-[#2F6B4F]">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>Correction Submitted</span>
                        </div>
                        <p className="text-[11px] leading-relaxed">
                          {feedbackSuccessMessage}
                        </p>
                        <p className="text-[10px] text-[#68766D] pt-1 border-t border-[#8FC49A]/40">
                          &bull; Notice: The currently active model is not retrained automatically. Approved corrections are reviewed for future offline dataset retraining.
                        </p>
                      </div>
                    ) : (
                      /* Active Correction Form */
                      <div className="space-y-3">
                        {feedbackError && (
                          <div className="p-2.5 rounded-xl bg-[#FDEEEE] border border-[#F6C6C6] text-[#C34A4A] text-[11px] flex items-center justify-between">
                            <span>{feedbackError}</span>
                            <button
                              type="button"
                              onClick={() => setFeedbackError(null)}
                              className="p-1 hover:bg-[#F6C6C6]/40 rounded"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        )}

                        <div>
                          <label className="text-[11px] font-semibold text-[#68766D] block mb-1.5">
                            Select Correct Waste Category:
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {FEEDBACK_CATEGORIES.map((cat) => {
                              const isSelected = selectedCorrectedClass === cat.value;
                              return (
                                <button
                                  key={cat.value}
                                  type="button"
                                  onClick={() => {
                                    setSelectedCorrectedClass(cat.value);
                                    setFeedbackError(null);
                                  }}
                                  className={`p-2.5 rounded-xl border text-left transition-all ${
                                    isSelected
                                      ? 'border-[#2F6B4F] bg-[#E5F1E7] text-[#173D2B] shadow-2xs font-semibold'
                                      : 'border-[#DCE7DE] bg-white text-[#68766D] hover:border-[#8FC49A] hover:bg-[#F7FAF7]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs">{cat.label}</span>
                                    {isSelected && <Check className="w-3.5 h-3.5 text-[#2F6B4F]" />}
                                  </div>
                                  <span className="text-[10px] text-[#8F9E94] block font-normal">
                                    {cat.description}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Optional Text Input */}
                        <div>
                          <label className="text-[11px] font-semibold text-[#68766D] block mb-1">
                            Additional note (optional):
                          </label>
                          <input
                            type="text"
                            value={feedbackNotes}
                            onChange={(e) => setFeedbackNotes(e.target.value)}
                            placeholder="e.g. Transparent PET beverage bottle with plastic cap attached"
                            className="w-full px-3 py-1.5 rounded-xl border border-[#DCE7DE] bg-[#F7FAF7] text-xs text-[#1C2B22] placeholder:text-[#8F9E94] focus:outline-hidden focus:ring-1 focus:ring-[#2F6B4F]"
                          />
                        </div>

                        {/* Submit Correction Button */}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[10px] text-[#8F9E94]">
                            Feedback is reviewed offline before model updates.
                          </span>
                          <button
                            type="button"
                            onClick={handleFeedbackSubmit}
                            disabled={!selectedCorrectedClass || isSubmittingFeedback}
                            className="px-4 py-2 rounded-xl bg-[#2F6B4F] hover:bg-[#173D2B] text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs disabled:opacity-40 transition-colors"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{isSubmittingFeedback ? 'Saving...' : 'Submit Correction'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-14 text-center text-xs text-[#8F9E94] space-y-2.5">
                <div className="w-12 h-12 rounded-2xl bg-[#E5F1E7]/50 text-[#2F6B4F] flex items-center justify-center mx-auto border border-[#8FC49A]/30">
                  <Sparkles className="w-6 h-6" />
                </div>
                <p className="font-medium text-[#68766D]">Click &quot;Classify Waste&quot; to inspect item and identify the recommended bin.</p>
              </div>
            )}
          </div>

          {/* Actuator Execution Log */}
          {hardwareLog && (
            <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5.5 shadow-2xs space-y-3 card-premium">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#DCE7DE]">
                <span className="text-xs font-semibold text-[#173D2B] flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#2F6B4F]" />
                  Physical Actuator Status
                </span>
                <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full border border-[#8FC49A]/50 bg-[#E5F1E7] text-[#2F6B4F] uppercase">
                  {hardwareLog.mode === 'serial' ? 'Command Acknowledged' : 'Mock Command Simulated'}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#173D2B]">
                    {hardwareLog.command} Triggered
                  </span>
                  <span className="text-[10px] font-mono text-[#8F9E94]">
                    {new Date(hardwareLog.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-[11px] text-[#68766D]">
                  {hardwareLog.message}
                </p>
                <div className="flex items-center gap-1.5 text-[11px] text-[#2F6B4F] font-semibold pt-1">
                  <Check className="w-3.5 h-3.5" />
                  <span>Lid opened (Holds 4 seconds before returning)</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
