import React, { useState, useRef, useEffect } from 'react';
import { Upload, Camera, Images, CheckCircle2, ArrowRight, Sparkles, VideoOff } from 'lucide-react';
import type { SampleImage } from '../../data/breedData';

interface ImageUploadPanelProps {
  sampleImages: SampleImage[];
  selectedImageUrl: string;
  onSelectImage: (imageUrl: string, file?: File | null) => void;
  onStartAnalysis: () => void;
  isAnalyzing: boolean;
}

export const ImageUploadPanel: React.FC<ImageUploadPanelProps> = ({
  sampleImages,
  selectedImageUrl,
  onSelectImage,
  onStartAnalysis,
  isAnalyzing,
}) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'camera' | 'samples'>('samples');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser camera access is not available in this context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      setCameraError(err.message || 'Camera permission denied.');
    }
  };

  const captureSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `camera-capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
      const url = URL.createObjectURL(file);
      onSelectImage(url, file);
      stopCamera();
    }, 'image/jpeg', 0.92);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const objectUrl = URL.createObjectURL(file);
      onSelectImage(objectUrl, file);
    }
  };

  return (
    <div className="glass-panel p-5 rounded-2xl border border-[rgba(120,220,255,0.12)] flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display text-sm font-bold text-white uppercase tracking-wider">UPLOAD IMAGE</h3>
        <span className="text-[10px] bg-[#2DE2E6]/10 text-[#2DE2E6] px-2 py-0.5 rounded border border-[#2DE2E6]/30 font-mono">
          CV PIPELINE
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1 bg-[#07111D] p-1 rounded-xl mb-4 border border-[rgba(120,220,255,0.1)]">
        <button
          type="button"
          onClick={() => {
            stopCamera();
            setActiveTab('upload');
          }}
          className={`py-2 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'upload'
              ? 'bg-[#0D1C2A] text-[#2DE2E6] border border-[#2DE2E6]/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('camera')}
          className={`py-2 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'camera'
              ? 'bg-[#0D1C2A] text-[#2DE2E6] border border-[#2DE2E6]/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Camera</span>
        </button>
        <button
          type="button"
          onClick={() => {
            stopCamera();
            setActiveTab('samples');
          }}
          className={`py-2 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'samples'
              ? 'bg-[#0D1C2A] text-[#2DE2E6] border border-[#2DE2E6]/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Images className="w-3.5 h-3.5" />
          <span>Samples</span>
        </button>
      </div>

      <div className="flex-1 flex flex-col justify-between space-y-4">
        {activeTab === 'upload' && (
          <label className="flex-1 border-2 border-dashed border-[rgba(120,220,255,0.2)] hover:border-[#2DE2E6] rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer bg-[#07111D]/50 transition-all duration-200 group min-h-[220px]">
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFileUpload} />
            <div className="p-4 rounded-full bg-[#2DE2E6]/10 text-[#2DE2E6] mb-3 group-hover:scale-110 transition-transform">
              <Upload className="w-6 h-6" />
            </div>
            <p className="text-xs font-semibold text-white">DRAG & DROP OR BROWSE</p>
            <p className="text-[11px] text-slate-400 mt-1">JPG, PNG, WEBP up to 10MB</p>
          </label>
        )}

        {activeTab === 'camera' && (
          <div className="flex-1 border border-slate-800 rounded-xl p-4 flex flex-col items-center justify-center bg-[#07111D]/50 text-center min-h-[220px] space-y-3">
            {cameraActive ? (
              <>
                <video ref={videoRef} autoPlay playsInline className="w-full h-40 object-cover rounded-lg bg-black" />
                <div className="flex gap-2 w-full">
                  <button
                    type="button"
                    onClick={captureSnapshot}
                    className="flex-1 py-2 rounded-lg bg-[#2DE2E6] text-[#07111D] text-xs font-bold"
                  >
                    Capture Frame
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs"
                  >
                    Stop
                  </button>
                </div>
              </>
            ) : (
              <>
                {cameraError ? <VideoOff className="w-8 h-8 text-amber-400" /> : <Camera className="w-8 h-8 text-[#2DE2E6]" />}
                <p className="text-xs font-medium text-white">Device Camera Capture</p>
                {cameraError && <p className="text-[11px] text-amber-300">{cameraError}</p>}
                <button
                  type="button"
                  onClick={startCamera}
                  className="px-4 py-2 rounded-lg bg-[#2DE2E6]/15 border border-[#2DE2E6]/40 text-[#2DE2E6] text-xs font-semibold"
                >
                  Enable Camera
                </button>
              </>
            )}
          </div>
        )}

        {activeTab === 'samples' && (
          <div className="space-y-2">
            <p className="text-xs text-slate-400 font-medium">Select a sample image to submit to the AI pipeline:</p>
            <div className="grid grid-cols-1 gap-2.5">
              {sampleImages.map((sample) => {
                const isSelected = selectedImageUrl === sample.imageUrl;
                return (
                  <div
                    key={sample.id}
                    onClick={() => onSelectImage(sample.imageUrl, null)}
                    className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all duration-200 ${
                      isSelected
                        ? 'bg-[#0D1C2A] border-[#2DE2E6] shadow-[0_0_15px_rgba(45,226,230,0.15)]'
                        : 'bg-[#07111D]/70 border-[rgba(120,220,255,0.1)] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={sample.imageUrl}
                        alt={sample.name}
                        className="w-12 h-12 rounded-lg object-cover border border-slate-700"
                      />
                      <div>
                        <p className="text-xs font-bold text-white">{sample.name}</p>
                        <p className="text-[11px] text-[#2DE2E6]">Sample #{sample.id}</p>
                      </div>
                    </div>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-[#2DE2E6]" />}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {selectedImageUrl && (
          <div className="relative rounded-xl overflow-hidden border border-[#2DE2E6]/30 bg-black/40 h-44">
            <img src={selectedImageUrl} alt="Preview" className="w-full h-full object-contain" />
            <div className="absolute top-2 left-2 bg-[#0D1C2A]/90 backdrop-blur px-2 py-0.5 rounded text-[10px] text-[#2DE2E6] font-mono border border-[#2DE2E6]/30">
              IMAGE READY
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onStartAnalysis}
          disabled={isAnalyzing || !selectedImageUrl}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-2 hover:opacity-95 shadow-[0_0_20px_rgba(45,226,230,0.25)] disabled:opacity-50 transition-all duration-200"
        >
          {isAnalyzing ? (
            <>
              <Sparkles className="w-4 h-4 animate-spin text-[#07111D]" />
              <span>ANALYZING BREED...</span>
            </>
          ) : (
            <>
              <span>ANALYZE BREED</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
