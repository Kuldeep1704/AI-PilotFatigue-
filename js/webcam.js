/**
 * Webcam & Facial Landmark Engine
 * Uses MediaPipe Face Mesh to extract real-time EAR and MAR.
 */

class WebcamEngine {
    constructor() {
        this.videoElement = document.getElementById('webcam-video');
        this.canvasElement = document.getElementById('face-landmarks-canvas');
        this.canvasCtx = this.canvasElement.getContext('2d');
        
        this.faceMesh = null;
        this.camera = null;
        this.isActive = false;

        this.metrics = {
            ear: 0.32,
            mar: 0.15,
            pose: 0.02,
            isFaceDetected: false
        };

        this.initFaceMesh();
    }

    initFaceMesh() {
        this.faceMesh = new window.FaceMesh({locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
        }});
        
        this.faceMesh.setOptions({
            maxNumFaces: 1,
            refineLandmarks: true,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
        });

        this.faceMesh.onResults(this.onResults.bind(this));
    }

    calcDistance(p1, p2) {
        return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
    }

    // Standard EAR formula calculation based on landmark points
    calcEAR(eyeLandmarks) {
        // MediaPipe eye indices usually map to:
        // P1 -> 0 (left/right corner)
        // P2 -> 1 (top)
        // P3 -> 2 (top)
        // P4 -> 3 (right/left corner)
        // P5 -> 4 (bottom)
        // P6 -> 5 (bottom)
        const v1 = this.calcDistance(eyeLandmarks[1], eyeLandmarks[5]);
        const v2 = this.calcDistance(eyeLandmarks[2], eyeLandmarks[4]);
        const h = this.calcDistance(eyeLandmarks[0], eyeLandmarks[3]);
        if (h === 0) return 0;
        return (v1 + v2) / (2.0 * h);
    }

    extractFeatures(landmarks) {
        // MediaPipe FaceMesh exact indices for eyes
        // Right eye indices (subset approximating 6 points)
        const rightEye = [33, 160, 158, 133, 153, 144].map(idx => landmarks[idx]);
        // Left eye indices
        const leftEye = [362, 385, 387, 263, 373, 380].map(idx => landmarks[idx]);
        
        const rightEAR = this.calcEAR(rightEye);
        const leftEAR = this.calcEAR(leftEye);
        
        // Average EAR
        this.metrics.ear = (rightEAR + leftEAR) / 2.0;

        // Mouth MAR (Outer lips)
        const topLip = landmarks[13];
        const bottomLip = landmarks[14];
        const leftMouth = landmarks[61];
        const rightMouth = landmarks[291];
        
        const vMouth = this.calcDistance(topLip, bottomLip);
        const hMouth = this.calcDistance(leftMouth, rightMouth);
        this.metrics.mar = hMouth > 0 ? (vMouth / hMouth) : 0;

        // Head pose rough estimation (nose deviation from center of eyes)
        const nose = landmarks[1];
        const centerEyesX = (landmarks[33].x + landmarks[263].x) / 2.0;
        this.metrics.pose = Math.abs(nose.x - centerEyesX);
    }

    onResults(results) {
        if (!this.isActive) return;

        this.canvasCtx.save();
        this.canvasCtx.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);
        
        // Draw the video stream
        this.canvasCtx.drawImage(
            results.image, 0, 0, this.canvasElement.width, this.canvasElement.height
        );

        if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
            this.metrics.isFaceDetected = true;
            const landmarks = results.multiFaceLandmarks[0];
            
            // Extract EAR, MAR, POSE
            this.extractFeatures(landmarks);

            // Draw Landmarks (Visual L3 logic)
            if (window.drawConnectors && window.FACEMESH_TESSELATION) {
                 window.drawConnectors(this.canvasCtx, landmarks, window.FACEMESH_TESSELATION, 
                    {color: 'rgba(0, 240, 255, 0.2)', lineWidth: 1});
                 window.drawConnectors(this.canvasCtx, landmarks, window.FACEMESH_RIGHT_EYE, 
                    {color: 'var(--accent-cyan)', lineWidth: 2});
                 window.drawConnectors(this.canvasCtx, landmarks, window.FACEMESH_LEFT_EYE, 
                    {color: 'var(--accent-cyan)', lineWidth: 2});
            } else {
                // Fallback draw dots if utils fail to load
                this.canvasCtx.fillStyle = '#00F0FF';
                for (const point of landmarks) {
                    this.canvasCtx.beginPath();
                    this.canvasCtx.arc(point.x * this.canvasElement.width, point.y * this.canvasElement.height, 1, 0, 2 * Math.PI);
                    this.canvasCtx.fill();
                }
            }
            
            // UI Warning overlay for eyes closed directly on canvas
            if (this.metrics.ear < 0.23) {
                this.canvasCtx.fillStyle = '#FF3333';
                this.canvasCtx.font = "bold 20px 'Outfit'";
                this.canvasCtx.fillText("EYES CLOSED", 20, 40);
            }

        } else {
            this.metrics.isFaceDetected = false;
        }
        this.canvasCtx.restore();
    }

    async start() {
        if (this.isActive) return;
        this.isActive = true;

        if (!this.camera) {
            this.camera = new window.Camera(this.videoElement, {
                onFrame: async () => {
                    if (this.isActive) {
                        await this.faceMesh.send({image: this.videoElement});
                    }
                },
                width: 640,
                height: 480
            });
        }
        
        await this.camera.start();
        document.getElementById('feed-placeholder').style.display = 'none'; // hide simulation placeholder
        document.getElementById('face-box').style.display = 'none'; // hide basic box
    }

    stop() {
        this.isActive = false;
        if (this.camera) {
            this.camera.stop();
        }
        this.canvasCtx.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);
        document.getElementById('feed-placeholder').style.display = 'flex'; // show placeholder
    }
}

window.WebcamEngine = WebcamEngine;
