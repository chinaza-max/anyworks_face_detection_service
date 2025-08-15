const faceapi = require('face-api.js');
const canvas = require('canvas');
const fetch = require('node-fetch');
const path = require('path');
const fs = require('fs');

const { Canvas, Image, ImageData } = canvas;
faceapi.env.monkeyPatch({ Canvas, Image, ImageData, fetch });

const MODEL_PATH = path.join(__dirname, 'face-api.js-models');

async function loadModels() {
  try {
    console.log('Loading face detection models...');
    await faceapi.nets.ssdMobilenetv1.loadFromDisk(MODEL_PATH);
    await faceapi.nets.faceLandmark68Net.loadFromDisk(MODEL_PATH);
    await faceapi.nets.faceRecognitionNet.loadFromDisk(MODEL_PATH);
    await faceapi.nets.ageGenderNet.loadFromDisk(MODEL_PATH);
    console.log('All models loaded successfully');
  } catch (error) {
    console.error('Error loading models:', error);
    throw error;
  }
}

function calculateDistance(p1, p2) {
  return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
}

function averagePoint(points) {
  const sum = points.reduce((acc, p) => ({
    x: acc.x + p.x,
    y: acc.y + p.y,
  }), { x: 0, y: 0 });
  return {
    x: sum.x / points.length,
    y: sum.y / points.length,
  };
}

function isLikelyCartoonFace(detection, landmarks, imageWidth, imageHeight, url) {
  if (!landmarks || !detection) return false;
  
  const faceBox = detection.box;
  const faceArea = faceBox.width * faceBox.height;
  const imageArea = imageWidth * imageHeight;
  const faceAreaRatio = faceArea / imageArea;
  
  if (faceAreaRatio < 0.02 || faceAreaRatio > 0.85) return true;
  if (!landmarks.positions || landmarks.positions.length !== 68) return false;
  
  const leftEye = landmarks.getLeftEye();
  const rightEye = landmarks.getRightEye();
  const nose = landmarks.getNose();
  const mouth = landmarks.getMouth();
  const jawLine = landmarks.getJawOutline();
  
  let cartoonScore = 0;
  const maxScore = 100;
  
  // Eye symmetry check
  const leftEyeCenter = averagePoint(leftEye);
  const rightEyeCenter = averagePoint(rightEye);
  const eyeSymmetryDiff = Math.abs(leftEyeCenter.y - rightEyeCenter.y);
  const eyeDistance = calculateDistance(leftEyeCenter, rightEyeCenter);
  const symmetryRatio = eyeSymmetryDiff / eyeDistance;
  
  if (symmetryRatio < 0.02) cartoonScore += 15;
  if (symmetryRatio > 0.15) cartoonScore += 20;
  
  // Eye size consistency
  const leftEyeWidth = Math.abs(leftEye[3].x - leftEye[0].x);
  const rightEyeWidth = Math.abs(rightEye[3].x - rightEye[0].x);
  const eyeSizeDiff = Math.abs(leftEyeWidth - rightEyeWidth) / Math.max(leftEyeWidth, rightEyeWidth);
  
  if (eyeSizeDiff > 0.3) cartoonScore += 15;
  
  // Facial proportions
  const faceWidth = faceBox.width;
  const faceHeight = faceBox.height;
  const aspectRatio = faceWidth / faceHeight;
  
  if (aspectRatio < 0.5 || aspectRatio > 1.1) cartoonScore += 15;
  
  // Eye-to-face ratio
  const avgEyeWidth = (leftEyeWidth + rightEyeWidth) / 2;
  const eyeToFaceRatio = (avgEyeWidth * 2) / faceWidth;
  
  if (eyeToFaceRatio > 0.4) cartoonScore += 20;
  if (eyeToFaceRatio < 0.15) cartoonScore += 10;
  
  // Mouth width check
  const mouthCorners = [mouth[0], mouth[6]];
  const mouthWidth = calculateDistance(mouthCorners[0], mouthCorners[1]);
  const mouthToFaceRatio = mouthWidth / faceWidth;
  
  if (mouthToFaceRatio > 0.6 || mouthToFaceRatio < 0.2) cartoonScore += 10;
  
  // Detection confidence adjustment
  if (detection.score < 0.75) cartoonScore += 5;
  
  const isCartoon = cartoonScore > 14;
  
  console.log(`Cartoon analysis - Score: ${cartoonScore}/${maxScore}, IsCartoon: ${isCartoon}`);
  console.log(`  Face ratio: ${faceAreaRatio.toFixed(3)}, Aspect: ${aspectRatio.toFixed(2)}`);
  console.log(`  Eye symmetry: ${symmetryRatio.toFixed(3)}, Size diff: ${eyeSizeDiff.toFixed(3)}`);
  console.log(`  Eye-to-face: ${eyeToFaceRatio.toFixed(3)}, Mouth-to-face: ${mouthToFaceRatio.toFixed(3)}`);
  
  return isCartoon;
}

// Enhanced version with multiple detection strategies
async function detectFaceEnhanced(url, saveDebugImage = false) {
  try {
    
    // Download and validate image
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const buffer = await response.buffer();
    console.log(`Image downloaded: ${buffer.length} bytes`);
    
    const img = await canvas.loadImage(buffer);
    console.log(`Image loaded: ${img.width}x${img.height}px`);
    
    // Create canvas
    const cnv = canvas.createCanvas(img.width, img.height);
    const ctx = cnv.getContext('2d');
    ctx.drawImage(img, 0, 0);
    
    // Try multiple detection approaches
    const detectionMethods = [
      {
        name: 'SSD MobileNet (default)',
        detect: () => faceapi.detectAllFaces(cnv).withFaceLandmarks()
      },
      {
        name: 'SSD MobileNet (low threshold)',
        detect: () => faceapi.detectAllFaces(cnv, 
          new faceapi.SsdMobilenetv1Options({ minConfidence: 0.1 })
        ).withFaceLandmarks()
      },
      {
        name: 'SSD MobileNet (very low threshold)', 
        detect: () => faceapi.detectAllFaces(cnv,
          new faceapi.SsdMobilenetv1Options({ minConfidence: 0.05 })
        ).withFaceLandmarks()
      }
    ];
    
    let bestResult = null;
    let allDetections = [];
    
    for (const method of detectionMethods) {
      try {
        console.log(`\nTrying detection method: ${method.name}`);
        const detections = await method.detect();
        console.log(`Found ${detections.length} potential faces`);
        
        if (detections.length > 0) {
          detections.forEach((det, idx) => {
            console.log(`  Face ${idx + 1}: confidence=${det.detection.score.toFixed(3)}, box=[${det.detection.box.x.toFixed(0)}, ${det.detection.box.y.toFixed(0)}, ${det.detection.box.width.toFixed(0)}, ${det.detection.box.height.toFixed(0)}]`);
          });
          
          if (!bestResult || detections.length > bestResult.detections.length) {
            bestResult = { method: method.name, detections };
          }
        }
        
        allDetections.push({ method: method.name, detections });
        
      } catch (methodError) {
        console.error(`Method ${method.name} failed:`, methodError.message);
      }
    }
    
    // Save debug image if requested
    if (saveDebugImage && bestResult && bestResult.detections.length > 0) {
      try {
        const debugCanvas = canvas.createCanvas(img.width, img.height);
        const debugCtx = debugCanvas.getContext('2d');
        debugCtx.drawImage(img, 0, 0);
        
        // Draw face boxes
        debugCtx.strokeStyle = 'red';
        debugCtx.lineWidth = 3;
        bestResult.detections.forEach((detection, idx) => {
          const box = detection.detection.box;
          debugCtx.strokeRect(box.x, box.y, box.width, box.height);
          debugCtx.fillStyle = 'red';
          debugCtx.font = '20px Arial';
          debugCtx.fillText(`${detection.detection.score.toFixed(2)}`, box.x, box.y - 5);
        });
        
        const debugBuffer = debugCanvas.toBuffer('image/png');
        const debugPath = `debug_${Date.now()}.png`;
        fs.writeFileSync(debugPath, debugBuffer);
        console.log(`Debug image saved: ${debugPath}`);
      } catch (debugError) {
        console.error('Failed to save debug image:', debugError.message);
      }
    }
    
    // Process results
    if (!bestResult || bestResult.detections.length === 0) {
      console.log('No faces detected with any method');
      return {
        url,
        valid: false,
        faceCount: 0,
        reason: 'No faces detected',
        allDetections: allDetections.map(r => ({
          method: r.method,
          count: r.detections.length
        }))
      };
    }
    
    console.log(`\nlength: ${bestResult.detections.length}`);

    for (const det of bestResult.detections) {
      console.log(`first `);
      console.log(`  Face: confidence=${det.detection.score.toFixed(3)}, box=[${det.detection.box.x.toFixed(0)}, ${det.detection.box.y.toFixed(0)}, ${det.detection.box.width.toFixed(0)}, ${det.detection.box.height.toFixed(0)}]`);
    }
    const validFaces = bestResult.detections.filter(det => det.detection.score > 0.1);
    const faceCount = validFaces.length;
    
    if (faceCount === 0) {
      return {
        url,
        valid: false,
        faceCount: 0,
        reason: 'No confident face detected (all below 0.1 threshold)',
        bestMethod: bestResult.method
      };
    }
    
    // Analyze the most confident face
    const bestFace = validFaces.reduce((best, current) => 
      current.detection.score > best.detection.score ? current : best
    );
    
    const isCartoon = isLikelyCartoonFace(bestFace.detection, bestFace.landmarks, img.width, img.height, url);
    
    return {
      url,
      valid: faceCount > 0, // Only consider single face as valid
      faceCount,
      confidence: bestFace.detection.score.toFixed(3),
      bestMethod: bestResult.method,
      cartoon: isCartoon,
      faceArea: (bestFace.detection.box.width * bestFace.detection.box.height / (img.width * img.height)).toFixed(3),
      imageSize: `${img.width}x${img.height}`,
      allDetections: allDetections.map(r => ({
        method: r.method,
        count: r.detections.length,
        maxConfidence: r.detections.length > 0 ? Math.max(...r.detections.map(d => d.detection.score)).toFixed(3) : '0'
      }))
    };
    
  } catch (err) {
    console.error('Detection failed:', err.message);
    return {
      url,
      valid: false,
      faceCount: 0,
      error: err.message,
      stack: err.stack
    };
  }
}

// Original function for backward compatibility
async function detectFace(url) {
  return detectFaceEnhanced(url, false);
}

// Test function to validate model loading and basic functionality
async function testDetection() {
  console.log('Testing face detection setup...');
  
  // Test with a known working image URL (you can replace this)
  const testImageUrl = 'https://via.placeholder.com/300x300/cccccc/000000?text=Test+Image';
  
  try {
    const result = await detectFaceEnhanced(testImageUrl, true);
    console.log('Test result:', result);
    return result;
  } catch (error) {
    console.error('Test failed:', error);
    return null;
  }
}

module.exports = { 
  loadModels, 
  detectFace, 
  detectFaceEnhanced,
  testDetection 
};