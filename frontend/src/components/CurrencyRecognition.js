import React, { useState, useRef } from "react";
import { DollarSign, Upload, AlertCircle } from "lucide-react";

function CurrencyRecognition({ addNotification }) {
  const [isLoading, setIsLoading] = useState(false);
  const [detectedCurrency, setDetectedCurrency] = useState(null);
  const fileInputRef = useRef(null);

  async function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    setIsLoading(true);
    setDetectedCurrency(null);

    try {
      const formData = new FormData();
      // 🔑 MUST be "file" (FastAPI UploadFile)
      formData.append("file", file);

      const res = await fetch(
        "https://currencydetection-production-0924.up.railway.app/predict",
        {
          method: "POST",
          body: formData,
        }
      );

      if (!res.ok) {
        throw new Error("Prediction failed");
      }

      const data = await res.json();

      /**
       * Expected backend response example:
       * { "prediction": "500" }
       */

      const result = {
        currency: "INR",
        denomination: data.prediction || "Unknown",
        confidence: data.confidence || null, // optional
      };

      setDetectedCurrency(result);

      addNotification(
        `Detected ₹${result.denomination}`,
        "success"
      );

      if (window.speechSynthesis) {
        const msg =
          result.denomination !== "Unknown"
            ? `Indian Rupees ${result.denomination}`
            : "Currency not clearly detected";

        window.speechSynthesis.speak(
          new SpeechSynthesisUtterance(msg)
        );
      }
    } catch (err) {
      addNotification("Currency detection failed", "error");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="bg-slate-800 bg-opacity-50 backdrop-blur-lg rounded-2xl p-6 border border-purple-500">
      <h2 className="text-2xl font-bold text-white mb-4 flex items-center">
        <DollarSign className="w-6 h-6 mr-2 text-purple-400" />
        Currency Recognition (AI)
      </h2>

      {/* Upload Button */}
      <div className="flex gap-4 mb-6">
        <button
          onClick={() => fileInputRef.current.click()}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg"
        >
          <Upload className="w-4 h-4" />
          Upload Image
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Loader */}
      {isLoading && (
        <div className="text-center py-8">
          <div className="animate-spin h-10 w-10 border-b-2 border-purple-500 mx-auto mb-4"></div>
          <p className="text-gray-400">Analyzing currency...</p>
        </div>
      )}

      {/* Result */}
      {detectedCurrency && (
        <div className="bg-green-900 bg-opacity-40 rounded-xl p-6 border border-green-400">
          <h3 className="text-xl font-bold text-white mb-4 flex items-center">
            <AlertCircle className="w-5 h-5 mr-2 text-green-400" />
            Detection Result
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-800 p-4 rounded-lg">
              <p className="text-gray-400 text-sm">Currency</p>
              <p className="text-white text-lg font-bold">
                {detectedCurrency.currency}
              </p>
            </div>

            <div className="bg-slate-800 p-4 rounded-lg">
              <p className="text-gray-400 text-sm">Denomination</p>
              <p className="text-white text-lg font-bold">
                ₹{detectedCurrency.denomination}
              </p>
            </div>

            {detectedCurrency.confidence && (
              <div className="bg-slate-800 p-4 rounded-lg col-span-2">
                <p className="text-gray-400 text-sm">Confidence</p>
                <p className="text-green-400 text-lg font-bold">
                  {detectedCurrency.confidence}%
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default CurrencyRecognition;
