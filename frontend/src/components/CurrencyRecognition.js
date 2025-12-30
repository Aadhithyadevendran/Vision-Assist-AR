import React, { useState, useRef } from "react";
import { DollarSign, Upload, AlertCircle, Camera } from "lucide-react";

function CurrencyRecognition({ addNotification }) {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [preview, setPreview] = useState(null); // NEW
  const [cameraOn, setCameraOn] = useState(false); // NEW

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  async function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    setPreview(URL.createObjectURL(file)); // NEW
    await detectCurrency(file);
  }

  async function detectCurrency(file) {
    setIsLoading(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(
        "https://currencydetection-production-0924.up.railway.app/predict",
        {
          method: "POST",
          body: formData,
        }
      );

      if (!response.ok) throw new Error("Prediction failed");

      const data = await response.json();
      setResult(data);

      addNotification(`Detected ₹${data.label}`, "success");

      if (window.speechSynthesis) {
        window.speechSynthesis.speak(
          new SpeechSynthesisUtterance(`Indian Rupees ${data.label}`)
        );
      }
    } catch (err) {
      addNotification("Server error during prediction", "error");
    } finally {
      setIsLoading(false);
    }
  }

  // NEW – Start camera
  async function startCamera() {
    setCameraOn(true);
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    videoRef.current.srcObject = stream;
  }

  // NEW – Capture image from camera
  function captureImage() {
    const canvas = canvasRef.current;
    const video = videoRef.current;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);

    canvas.toBlob((blob) => {
      setPreview(URL.createObjectURL(blob));
      detectCurrency(blob);
    }, "image/jpeg");

    video.srcObject.getTracks().forEach((t) => t.stop());
    setCameraOn(false);
  }

  return (
    <div className="bg-slate-800 bg-opacity-50 backdrop-blur-lg rounded-2xl p-6 border border-purple-500">
      <h2 className="text-2xl font-bold text-white mb-4 flex items-center">
        <DollarSign className="w-6 h-6 mr-2 text-purple-400" />
        Currency Recognition (AI)
      </h2>

      {/* Buttons */}
      <div className="flex gap-4 mb-6">
        <button
          onClick={() => fileInputRef.current.click()}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg"
        >
          <Upload className="w-4 h-4" />
          Upload Image
        </button>

        <button
          onClick={startCamera}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
        >
          <Camera className="w-4 h-4" />
          Open Camera
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Camera View */}
      {cameraOn && (
        <div className="mb-6">
          <video
            ref={videoRef}
            autoPlay
            className="rounded-lg w-full mb-3"
          />
          <button
            onClick={captureImage}
            className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2 rounded-lg"
          >
            Capture & Detect
          </button>
          <canvas ref={canvasRef} className="hidden" />
        </div>
      )}

      {/* Image Preview */}
      {preview && (
        <div className="mb-6">
          <p className="text-gray-400 mb-2">Input Image</p>
          <img
            src={preview}
            alt="Preview"
            className="rounded-lg border border-slate-600"
          />
        </div>
      )}

      {/* Loader */}
      {isLoading && (
        <div className="text-center py-6">
          <div className="animate-spin h-8 w-8 border-b-2 border-purple-500 mx-auto mb-3"></div>
          <p className="text-gray-400">Analyzing currency…</p>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="bg-green-900 bg-opacity-40 rounded-xl p-6 border border-green-400">
          <h3 className="text-xl font-bold text-white mb-4 flex items-center">
            <AlertCircle className="w-5 h-5 mr-2 text-green-400" />
            Detection Result
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-800 p-4 rounded-lg">
              <p className="text-gray-400 text-sm">Currency</p>
              <p className="text-white text-lg font-bold">INR</p>
            </div>

            <div className="bg-slate-800 p-4 rounded-lg">
              <p className="text-gray-400 text-sm">Denomination</p>
              <p className="text-white text-lg font-bold">₹{result.label}</p>
            </div>

            <div className="bg-slate-800 p-4 rounded-lg col-span-2">
              <p className="text-gray-400 text-sm">Confidence</p>
              <p className="text-green-400 text-lg font-bold">
                {(result.confidence * 100).toFixed(2)}%
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CurrencyRecognition;
