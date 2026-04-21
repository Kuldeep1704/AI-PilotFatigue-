/**
 * Simulation Engine for AIPF Pro
 * Generates synthetic multimodal data (Vision + Physical)
 * based on selected scenario and environment parameters.
 */

class MultimodalSimulation {
    constructor() {
        this.isRunning = false;
        this.scenario = 'normal'; // normal, night, turbulence, extreme
        
        // Environment
        this.turbulenceLevel = 0; // 0 - 100
        this.lightingLevel = 100; // 0 - 100
        
        // Internal state
        this.fatigueLevel = 0; // 0 to 1
        
        // Output Metrics
        this.metrics = {
            ear: 0.32,  // Eye Aspect Ratio (Normal > 0.25)
            mar: 0.15,  // Mouth Aspect Ratio (Yawn > 0.6)
            pose: 0.02, // Head Pose variance
            hrv: 72,    // Heart Rate Variability
            eda: 1.2    // Electrodermal Activity
        };
        
        this.callbacks = {
            onTick: null
        };
    }
    
    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.lastTime = performance.now();
        this.tick();
    }
    
    stop() {
        this.isRunning = false;
    }
    
    setScenario(scenario) {
        this.scenario = scenario;
        switch(scenario) {
            case 'normal':
                this.turbulenceLevel = 0;
                this.lightingLevel = 100;
                this.fatigueLevel = 0.1;
                break;
            case 'night':
                this.turbulenceLevel = 10;
                this.lightingLevel = 20;
                this.fatigueLevel = 0.4;
                break;
            case 'turbulence':
                this.turbulenceLevel = 80;
                this.lightingLevel = 90;
                this.fatigueLevel = 0.5;
                break;
            case 'extreme':
                this.turbulenceLevel = 30;
                this.lightingLevel = 40;
                this.fatigueLevel = 0.9;
                break;
        }
    }
    
    tick() {
        if (!this.isRunning) return;
        
        const now = performance.now();
        const dt = (now - this.lastTime) / 1000;
        this.lastTime = now;
        
        this._updateMetrics(dt);
        
        if (this.callbacks.onTick) {
            this.callbacks.onTick(this.metrics);
        }
        
        // Update 10 times per second
        setTimeout(() => this.tick(), 100);
    }
    
    _updateMetrics(dt) {
        // Base targets based on fatigue
        let targetEar = 0.32 - (this.fatigueLevel * 0.15); // Severe fatigue drops EAR to ~0.17
        let targetMar = 0.15 + (this.fatigueLevel * 0.5);  // Severe fatigue increases MAR (yawning)
        let targetHrv = 72 + (this.fatigueLevel * 25);     // Fatigue increases HR/Stress
        let targetEda = 1.2 + (this.fatigueLevel * 3.0);
        let targetPose = 0.02 + (this.fatigueLevel * 0.1); // Head nodding
        
        // Apply turbulence noise
        const noiseMulti = (this.turbulenceLevel / 100) * 0.1;
        targetEar += (Math.random() * 2 - 1) * noiseMulti;
        targetPose += (Math.random() * 2 - 1) * noiseMulti * 2;
        
        // Random blink simulation (sharp EAR drop)
        const blinkProb = 0.02 + (this.fatigueLevel * 0.05); // More blinks/microsleeps when tired
        if (Math.random() < blinkProb) {
            targetEar = 0.05; // blink!
        }
        
        // Micro-fluctuations
        targetHrv += (Math.random() * 4 - 2); // HRV fluctuates
        targetEda += (Math.random() * 0.4 - 0.2);
        
        // Smooth transitions (except blinks which should be fast)
        const smoothFactor = targetEar < 0.1 ? 0.9 : 0.2; // fast drop for blink
        
        this.metrics.ear += (targetEar - this.metrics.ear) * smoothFactor;
        this.metrics.mar += (targetMar - this.metrics.mar) * 0.1;
        this.metrics.hrv += (targetHrv - this.metrics.hrv) * 0.05;
        this.metrics.eda += (targetEda - this.metrics.eda) * 0.05;
        this.metrics.pose += (targetPose - this.metrics.pose) * 0.2;
        
        // Clamp values
        this.metrics.ear = Math.max(0, this.metrics.ear);
        this.metrics.mar = Math.max(0, this.metrics.mar);
        this.metrics.hrv = Math.max(40, Math.min(180, this.metrics.hrv));
        this.metrics.eda = Math.max(0.1, this.metrics.eda);
    }
}

window.SimulationEngine = MultimodalSimulation;
