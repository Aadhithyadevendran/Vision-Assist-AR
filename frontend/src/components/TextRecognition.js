// import React, { useState, useRef, useEffect, useCallback } from "react";
// import Tesseract from "tesseract.js";
// import { Camera, Upload, Play, Square, FileText } from "lucide-react";

// function TextRecognition({ addNotification }) {
//   const [isLoading, setIsLoading] = useState(false);
//   const [isDetecting, setIsDetecting] = useState(false);
//   const [imageSource, setImageSource] = useState(null);
//   const [recognizedText, setRecognizedText] = useState("");
//   const [progress, setProgress] = useState(0);

//   const videoRef = useRef(null);
//   const canvasRef = useRef(null);
//   const fileInputRef = useRef(null);
//   const streamRef = useRef(null);
//   const detectionIntervalRef = useRef(null);

//   // --- Start webcam ---
//   const startWebcam = async () => {
//     try {
//       const stream = await navigator.mediaDevices.getUserMedia({
//         video: { facingMode: "environment" },
//       });

//       if (videoRef.current) {
//         videoRef.current.srcObject = stream;
//         streamRef.current = stream;
//         setImageSource("webcam");
//         addNotification("Camera started successfully", "success");
//       }
//     } catch (error) {
//       console.error("Error accessing webcam:", error);
//       addNotification("Failed to access camera", "error");
//     }
//   };

//   // --- Stop webcam ---
//   const stopWebcam = () => {
//     if (streamRef.current) {
//       streamRef.current.getTracks().forEach((track) => track.stop());
//       streamRef.current = null;
//       setIsDetecting(false);
//       setImageSource(null);
//       setRecognizedText("");
//       if (detectionIntervalRef.current) {
//         clearInterval(detectionIntervalRef.current);
//       }
//       addNotification("Camera stopped", "info");
//     }
//   };

//   // --- Handle image upload ---
//   const handleFileUpload = (event) => {
//     const file = event.target.files[0];
//     if (file) {
//       const reader = new FileReader();
//       reader.onload = (e) => {
//         const img = new Image();
//         img.onload = () => {
//           setImageSource("upload");
//           const canvas = canvasRef.current;
//           canvas.width = img.width;
// canvas.height = img.height;
// canvas.getContext("2d").drawImage(img, 0, 0);
// recognizeTextFromCanvas();


//           setTimeout(() => {
//             recognizeTextFromCanvas();
//           }, 100);
//         };

//         img.src = e.target.result;
//       };
//       reader.readAsDataURL(file);
//     }
//   };

//   // --- Recognize text from canvas ---
//   const recognizeTextFromCanvas = useCallback(async () => {
//     const canvas = canvasRef.current;
//     if (!canvas) return;

//     try {
//       setIsLoading(true);
//       setProgress(0);
//       const result = await Tesseract.recognize(canvas, "eng", {
//         tessedit_pageseg_mode: Tesseract.PSM.AUTO,
//         preserve_interword_spaces: "1",
//         logger: (m) => {
//           if (m.status === "recognizing text") {
//             setProgress(Math.round(m.progress * 100));
//           }
//         },
//       });

//       const text = result.data.text.trim();
//       setRecognizedText(text);
//       if (text.length > 0) {
//         addNotification(
//           `Recognized text: "${text.slice(0, 50)}..."`,
//           "success"
//         );
//       } else {
//         addNotification("No readable text detected", "info");
//       }
//     } catch (error) {
//       console.error("OCR error:", error);
//       addNotification("Error during text recognition", "error");
//     } finally {
//       setIsLoading(false);
//     }
//   }, [addNotification]);

//   // --- Continuous recognition (for webcam) ---
//   useEffect(() => {
//     if (isDetecting && imageSource === "webcam" && videoRef.current) {
//       if (detectionIntervalRef.current) {
//         clearInterval(detectionIntervalRef.current);
//       }

//       detectionIntervalRef.current = setInterval(() => {
//         const canvas = canvasRef.current;
//         const video = videoRef.current;
//         if (video && video.readyState === 4) {
//           const ctx = canvas.getContext("2d");
//           canvas.width = video.videoWidth;
//           canvas.height = video.videoHeight;
//           ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
//           recognizeTextFromCanvas();
//         }
//       }, 4000); // every 4 seconds to reduce CPU load
//     } else {
//       if (detectionIntervalRef.current) {
//         clearInterval(detectionIntervalRef.current);
//       }
//     }

//     return () => {
//       if (detectionIntervalRef.current) {
//         clearInterval(detectionIntervalRef.current);
//       }
//     };
//   }, [isDetecting, imageSource, recognizeTextFromCanvas]);

//   return (
//     <div className="space-y-6">
//       <div className="bg-slate-800 bg-opacity-50 backdrop-blur-lg rounded-2xl p-6 border border-purple-500">
//         <h2 className="text-2xl font-bold text-white mb-4 flex items-center">
//           <FileText className="w-6 h-6 mr-2 text-purple-400" />
//           Real-Time Text Recognition
//         </h2>

//         {isLoading && (
//           <div className="text-center py-6">
//             <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto mb-3"></div>
//             <p className="text-gray-300">Analyzing text... ({progress}%)</p>
//           </div>
//         )}

//         <div className="flex flex-wrap gap-3 mb-6">
//           {!imageSource && (
//             <>
//               <button
//                 onClick={startWebcam}
//                 className="flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
//               >
//                 <Camera className="w-4 h-4" />
//                 <span>Start Camera</span>
//               </button>

//               <button
//                 onClick={() => fileInputRef.current?.click()}
//                 className="flex items-center space-x-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition"
//               >
//                 <Upload className="w-4 h-4" />
//                 <span>Upload Image</span>
//               </button>
//             </>
//           )}

//           {imageSource === "webcam" && (
//             <>
//               <button
//                 onClick={() => setIsDetecting(!isDetecting)}
//                 className={`flex items-center space-x-2 px-4 py-2 ${
//                   isDetecting
//                     ? "bg-red-600 hover:bg-red-700"
//                     : "bg-green-600 hover:bg-green-700"
//                 } text-white rounded-lg transition`}
//               >
//                 {isDetecting ? (
//                   <Square className="w-4 h-4" />
//                 ) : (
//                   <Play className="w-4 h-4" />
//                 )}
//                 <span>
//                   {isDetecting ? "Stop Recognition" : "Start Recognition"}
//                 </span>
//               </button>

//               <button
//                 onClick={stopWebcam}
//                 className="flex items-center space-x-2 px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition"
//               >
//                 <Square className="w-4 h-4" />
//                 <span>Stop Camera</span>
//               </button>
//             </>
//           )}
//         </div>

//         {/* Hidden file input */}
//         <input
//           ref={fileInputRef}
//           type="file"
//           accept="image/*"
//           onChange={handleFileUpload}
//           className="hidden"
//         />

//         {/* Video / Canvas Display */}
//         <div
//           className="relative bg-black rounded-lg overflow-hidden"
//           style={{ minHeight: "400px" }}
//         >
//           <video
//             ref={videoRef}
//             autoPlay
//             playsInline
//             muted
//             className={`w-full ${
//               imageSource === "webcam" ? "block" : "hidden"
//             }`}
//           />
//           <canvas ref={canvasRef} className="absolute inset-0" />

//           {!imageSource && (
//             <div className="absolute inset-0 flex items-center justify-center">
//               <div className="text-center">
//                 <Camera className="w-16 h-16 text-gray-600 mx-auto mb-4" />
//                 <p className="text-gray-400">
//                   Select a source to start text recognition
//                 </p>
//               </div>
//             </div>
//           )}
//         </div>

//         {/* Recognized Text */}
//         {recognizedText && (
//           <div className="mt-6 bg-slate-700 bg-opacity-50 rounded-lg p-4 border border-purple-400">
//             <h3 className="text-lg font-semibold text-white mb-2">
//               Recognized Text
//             </h3>
//             <pre className="text-gray-300 whitespace-pre-wrap">
//               {recognizedText}
//             </pre>
//           </div>
//         )}
//       </div>
//     </div>
//   );
// }

// export default TextRecognition;

import React, { useState, useRef, useEffect, useCallback } from "react";
import Tesseract from "tesseract.js";
import {
  Camera,
  Upload,
  Play,
  Square,
  FileText,
  Volume2,
  VolumeX
} from "lucide-react";

function TextRecognition({ addNotification }) {
  const [isLoading, setIsLoading] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [imageSource, setImageSource] = useState(null);
  const [recognizedText, setRecognizedText] = useState("");
  const [progress, setProgress] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);
  const processingRef = useRef(false);

  /* ================= SPEECH ================= */

  const speakText = (text) => {
    if (!text) return;

    // STOP anything already speaking
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.7;
    utterance.lang = "en-US";

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    addNotification("🔇 Reading stopped", "info");
  };

  /* ================= CAMERA ================= */

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      videoRef.current.srcObject = stream;
      streamRef.current = stream;
      setImageSource("webcam");
      addNotification("Camera started", "success");
    } catch {
      addNotification("Camera access denied", "error");
    }
  };

  const stopWebcam = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    clearInterval(intervalRef.current);
    stopSpeaking();
    setIsDetecting(false);
    setImageSource(null);
    setRecognizedText("");
  };

  /* ================= OCR ================= */

  const recognizeText = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;

    setIsLoading(true);
    setProgress(0);

    try {
      const result = await Tesseract.recognize(canvasRef.current, "eng", {
        logger: (m) => {
          if (m.status === "recognizing text") {
            setProgress(Math.round(m.progress * 100));
          }
        },
        preserve_interword_spaces: "1",
      });

      const text = result.data.text.trim();
      setRecognizedText(text);

      if (text) {
        addNotification("Text detected", "success");
        speakText(text); // 🔊 auto read ONCE
      } else {
        addNotification("No readable text", "info");
      }
    } catch {
      addNotification("OCR failed", "error");
    } finally {
      setIsLoading(false);
      processingRef.current = false;
    }
  }, [addNotification]);

  /* ================= LIVE OCR ================= */

  useEffect(() => {
    if (!isDetecting || imageSource !== "webcam") return;

    intervalRef.current = setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState !== 4) return;

      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d").drawImage(video, 0, 0);

      recognizeText();
    }, 6000);

    return () => clearInterval(intervalRef.current);
  }, [isDetecting, imageSource, recognizeText]);

  /* ================= IMAGE UPLOAD ================= */

  const handleUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext("2d").drawImage(img, 0, 0);
      setImageSource("upload");
      recognizeText();
    };
    img.src = URL.createObjectURL(file);
  };

  /* ================= UI ================= */

  return (
    <div className="bg-slate-800 p-6 rounded-2xl border border-purple-500">
      <h2 className="text-xl font-bold text-white mb-4 flex items-center">
        <FileText className="mr-2 text-purple-400" />
        Text Recognition
      </h2>

      {isLoading && (
        <p className="text-purple-300 mb-3">Processing… {progress}%</p>
      )}

      <div className="flex gap-3 mb-4 flex-wrap">
        {!imageSource && (
          <>
            <button onClick={startWebcam} className="btn-blue">
              <Camera /> Camera
            </button>
            <button onClick={() => fileInputRef.current.click()} className="btn-green">
              <Upload /> Upload
            </button>
          </>
        )}

        {imageSource === "webcam" && (
          <>
            <button onClick={() => setIsDetecting(!isDetecting)} className="btn-green">
              {isDetecting ? <Square /> : <Play />}
              {isDetecting ? "Stop OCR" : "Start OCR"}
            </button>
            <button onClick={stopWebcam} className="btn-gray">
              Stop Camera
            </button>
          </>
        )}
      </div>

      <input ref={fileInputRef} type="file" hidden onChange={handleUpload} />

      <div className="relative bg-black rounded-lg h-[400px] overflow-hidden">
        <video ref={videoRef} autoPlay muted playsInline className="w-full h-full" />
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      </div>

      {recognizedText && (
        <div className="mt-4 bg-slate-700 p-4 rounded text-gray-200">
          <div className="flex gap-3 mb-2">
            <button
              onClick={() => speakText(recognizedText)}
              className="flex items-center gap-2 text-purple-300"
            >
              <Volume2 /> Read
            </button>

            {isSpeaking && (
              <button
                onClick={stopSpeaking}
                className="flex items-center gap-2 text-red-400"
              >
                <VolumeX /> Stop
              </button>
            )}
          </div>

          <pre className="whitespace-pre-wrap">{recognizedText}</pre>
        </div>
      )}
    </div>
  );
}

export default TextRecognition;
